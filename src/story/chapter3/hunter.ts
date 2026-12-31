import { HUNTER as H } from '../../config';
import { DOOR_LINKS, OUTSIDE, roomAt } from '../../world/rooms';

/** Az álarcos alak esze: mit hall, mit lát, és hová megy. Nem ismeri a látványt; a testét a `sequences/Intruder.ts` mozgatja. */

export interface Point { x: number; z: number }
export type HunterState = 'walk' | 'listen' | 'inspect' | 'herd' | 'guard' | 'watch' | 'peek' | 'gone';
export type NoiseKind = keyof typeof H.hear;
export interface Noise extends Point { kind: NoiseKind; /** Fal vagy csukott ajtó van köztük. */ muffled: boolean }
/** Dani, ahogy az alak elől nézve van. */
export interface Quarry extends Point { phone: boolean; /** A szekrényben ül. */ hidden: boolean; outside: boolean; /** A padláson van: a helye az alatta lévő pont. */ above?: boolean; /** Épp a létrán mászik. */ climbing?: boolean }
export type Act = { type: 'lamp'; room: string } | { type: 'chair' } | { type: 'door'; id: string; open: boolean } | { type: 'caught' };

export interface Senses extends Point {
  dt: number;
  /** 0: +Z felé néz. */
  yaw: number;
  /** Végigért a kijelölt úton. */
  arrived: boolean;
  player: Quarry;
  /** Szabad-e a rálátás Danira. Csak akkor kérdezi, ha a távolság és a szög is jó. */
  clear: () => boolean;
  lit: (room: string) => boolean;
  /** Fel van-e már állítva a feldőlt szék. */
  chairUp: () => boolean;
  noise?: Noise | undefined;
}

/** Az alaprajz, amelyen jár. */
export interface Ground {
  /** Út a két pont között, az induló pont nélkül; ha oda nem lehet állni, a legközelebbi helyig. */
  route(from: Point, to: Point): Point[];
  /** Kijuthat-e Dani a bejáratig, ha az alak ott áll. */
  leaves(player: Point, figure: Point): boolean;
  /** A legközelebbi hely, ahol nem áll az útjában. */
  aside(player: Point, figure: Point): Point | undefined;
}

export interface Orders {
  /** Új út; `undefined`: marad a régi. Az üres út megállítja. */
  path: Point[] | undefined;
  pace: number;
  /** Álló helyzetben efelé fordul. */
  face: Point | undefined;
  /** Maga elé emeli a lámpát. */
  raise: boolean;
  /** Dani szeme elé tartja a lámpát. */
  dazzle: boolean;
  /** Körbevilágít. */
  sweep: boolean;
  /** Mennyire van fent a létrán, a padlás nyílásában, 0..1. */
  climb: number;
  /** Lehajol. */
  bow: boolean;
  /** Danira néz. */
  stare: boolean;
  /** Gyanakodva visszatartja a lélegzetét. */
  breathing: boolean;
  /** Ezeket az ajtókat nem csukja be maga után: erre vezet Dani útja kifelé. */
  leaveOpen: readonly string[];
  acts: Act[];
}

export interface Hunter {
  state: HunterState;
  /** Az egész körbejárás órája, és a mostani állapoté. */
  time: number;
  since: number;
  /** A következő megálló. */
  leg: number;
  /** Mennyi ideje áll a megállónál. */
  waited: number;
  acted: boolean;
  /** Kapott-e már utat ehhez az állapothoz. */
  sent: boolean;
  /** Amerre a zajt hallotta, vagy ahol Danit utoljára látta. */
  spot: Point;
  /** Újra hallotta: odamegy. */
  sure: boolean;
  /** Mennyi ideje látja; ennyi ideje nem látta. */
  noticed: number;
  unseen: number;
  /** Mennyi ideje van karnyújtásnyira. */
  near: number;
  /** Mennyi ideje áll tereléskor úgy, hogy nem mehet közelebb. */
  stuck: number;
  replan: number;
  /** Végzett: innen már csak lemegy a pincébe. */
  leaving: boolean;
  /** Elkezdett már felmászni a padlásra; és mikor látta meg ott Danit, a mászás kezdetétől. */
  peeked: boolean;
  alarm: number;
  seed: number;
}

export const createHunter = (seed: number): Hunter => ({
  state: 'walk', time: 0, since: 0, leg: 0, waited: 0, acted: false, sent: false, spot: { ...H.at.exit }, sure: false, noticed: 0, unseen: Infinity, near: 0, stuck: 0, replan: 0, leaving: false, peeked: false, alarm: 0, seed: Math.max(1, seed % 2147483647),
});

function random(h: Hunter): number { return (h.seed = (h.seed * 48271) % 2147483647) / 2147483647; }
const between = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

export function hears(at: Point, noise: Noise): boolean {
  return between(at, noise) < H.hear[noise.kind][noise.muffled ? 1 : 0];
}

/** Milyen messzire és milyen szögben lát; `near`-en belül körben, égő telefonlámpával `phone`-szor messzebbre. */
export interface Sight { angleDeg: number; near: number; distance: number; phone: number }

export function sees(at: Point, yaw: number, player: Point & Pick<Quarry, 'phone' | 'hidden'>, clear: () => boolean, sight: Sight = H.sight): boolean {
  if (player.hidden) return false;
  const distance = between(at, player);
  if (distance > sight.distance * (player.phone ? sight.phone : 1)) return false;
  const aside = Math.atan2(player.x - at.x, player.z - at.z) - yaw;
  // Karnyújtásnyiról oldalról és hátulról is észreveszi.
  if (distance > sight.near && Math.abs(Math.atan2(Math.sin(aside), Math.cos(aside))) > (sight.angleDeg * Math.PI) / 360) return false;
  return clear();
}

/** A helyiségtől a bejáratig vezető ajtók, sorban. */
export function exitDoors(room: string): readonly string[] {
  if (room === OUTSIDE) return [];
  const paths = new Map<string, readonly string[]>([[room, []]]);
  for (const [at, doors] of paths) for (const { id, a, b } of DOOR_LINKS) {
    const next = a === at ? b : b === at ? a : undefined;
    if (next === undefined || paths.has(next)) continue;
    paths.set(next, [...doors, id]);
    if (next === OUTSIDE && id === 'front') return paths.get(next)!;
    if (next === OUTSIDE) paths.delete(next);
  }
  return [];
}

/** A létrán van: a szeme a padlás nyílásában, vagy oda tart. */
const onLadder = (h: Hunter): boolean => h.state === 'peek' && h.peeked;

function enter(h: Hunter, state: HunterState): void {
  h.state = state;
  h.since = h.waited = h.stuck = h.replan = 0;
  h.sure = h.sent = h.acted = false;
}

/** Egy lépés: az érzékei szerint állapotot vált, és megmondja a testének, mit tegyen. */
export function stepHunter(h: Hunter, s: Senses, ground: Ground): Orders {
  const { dt, player } = s;
  h.time += dt;
  h.since += dt;
  const out: Orders = { path: undefined, pace: h.leaving ? H.herd : H.search, face: undefined, raise: false, dazzle: false, sweep: false, climb: 0, bow: false, stare: false, breathing: true, leaveOpen: [], acts: [] };
  if (h.state === 'gone') return out;
  if (!h.leaving && h.time > H.homeAfter && !onLadder(h)) goHome(h);

  // A padlásra csak a létráról lát be, onnan a házba nem.
  const inSight = player.above ? onLadder(h) && h.waited >= H.peek.up : !onLadder(h);
  const seen = inSight && sees(s, s.yaw, player, s.clear);
  h.noticed = seen ? Math.min(H.sight.notice, h.noticed + dt) : Math.max(0, h.noticed - dt);
  const aware = seen && h.noticed >= H.sight.notice;
  if (aware) h.unseen = 0; else h.unseen += dt;
  if (aware && !player.outside) h.spot = { x: player.x, z: player.z };

  // Akit beér, azt kiteszi. Hazafelé menet is, különben el lehetne állni az útját.
  const close = !player.hidden && !player.outside && !player.above && !player.climbing && between(s, player) < H.catch.distance && (aware || h.unseen < H.lose) && s.clear();
  h.near = close ? h.near + dt : 0;
  if (h.near >= H.catch.time) {
    out.acts.push({ type: 'caught' });
    h.near = 0;
    h.unseen = Infinity;
    goHome(h);
  }

  out.dazzle = h.near >= H.catch.raise;
  if (!h.leaving) react(h, s, aware);
  switch (h.state) {
    case 'walk': walk(h, s, ground, out); break;
    case 'listen':
      out.breathing = false;
      out.face = h.spot;
      if (!h.sent) out.path = [];
      h.sent = true;
      if (h.since >= H.listen) enter(h, h.sure ? 'inspect' : 'walk');
      break;
    case 'inspect':
      if (!h.sent) out.path = ground.route(s, h.spot);
      out.raise = h.sent && s.arrived;
      out.sweep = out.raise;
      if (out.raise && (h.waited += dt) >= H.inspect) enter(h, 'walk');
      else h.sent = true;
      break;
    case 'herd': herd(h, s, ground, out, aware); break;
    case 'peek': peek(h, s, ground, out, aware); break;
    case 'guard':
      if (!h.sent) out.path = ground.route(s, H.at.wardrobe);
      out.face = H.portrait;
      out.raise = h.sent && s.arrived;
      if (h.sent && s.arrived && (h.waited += dt) >= H.guard) { skipRoom(h, 'bedroom'); enter(h, 'walk'); } else h.sent = true;
      break;
    case 'watch':
      if (!h.sent) out.path = ground.route(s, h.acted ? H.at.aside : H.at.doorstep);
      out.face = player;
      out.stare = true;
      if (h.sent && s.arrived) {
        // Előbb félreáll, hogy az ajtó elférjen mellette.
        if (h.acted) { out.acts.push({ type: 'door', id: 'front', open: false }); skipStop(h, 'front'); enter(h, 'walk'); break; }
        if ((h.waited += dt) >= H.watch) { h.acted = true; h.sent = false; break; }
      }
      h.sent = true;
  }
  if (out.dazzle) out.stare = out.raise = true;
  return out;
}

function goHome(h: Hunter): void {
  h.leaving = true;
  h.leg = H.route.findIndex((stop) => stop.room === 'pantry');
  enter(h, 'walk');
}

/** Amit Dani tesz, az új állapotba viszi. */
function react(h: Hunter, s: Senses, aware: boolean): void {
  const { player, noise } = s, busy = h.state === 'guard' || h.state === 'watch';
  if (onLadder(h)) return;
  if (player.hidden && h.unseen < H.sawHide && !busy) return enter(h, 'guard');
  if (player.outside) {
    if (!busy && (h.state === 'herd' || (H.route[h.leg]?.act === 'front' && h.acted))) enter(h, 'watch');
    return;
  }
  if (aware && h.state !== 'herd') return enter(h, 'herd');
  if (!noise || h.state === 'herd' || busy || !hears(s, noise)) return;
  const spot = { x: noise.x, z: noise.z };
  if (h.state === 'walk' || h.state === 'peek') {
    enter(h, 'listen');
    h.sure = between(s, noise) < H.hear[noise.kind][noise.muffled ? 1 : 0] * H.loud;
    h.spot = spot;
  } else if (h.state === 'listen') {
    if (h.since > H.again) { h.sure = true; h.spot = spot; }
  } else if (between(spot, h.spot) > 1) { h.spot = spot; h.sent = false; h.waited = 0; }
}

/** Végigjárja a megállókat, aztán lemegy a pincébe. */
function walk(h: Hunter, s: Senses, ground: Ground, out: Orders): void {
  // Az előszobából először a padlásra néz be, ha Dani ott van.
  if (h.leg === 0 && !h.sent && !h.peeked && s.player.above) { enter(h, 'peek'); return; }
  const done = (stop: (typeof H.route)[number]) => (stop.act === 'lamp' && !s.lit(stop.room)) || (stop.act === 'chair' && s.chairUp());
  for (let stop = H.route[h.leg]; stop && !h.sent && done(stop); stop = H.route[h.leg]) h.leg++;
  const stop = H.route[h.leg];
  if (!h.sent) {
    out.path = ground.route(s, stop?.at ?? H.at.cellar);
    h.sent = true;
    return;
  }
  if (!s.arrived) return;
  if (!stop) { h.state = 'gone'; return; }
  out.face = stop.face;
  out.raise = stop.act !== 'chair';
  out.bow = stop.act === 'chair' && h.waited > 0 && h.waited < stop.wait * H.bent;
  if (h.waited === 0) h.waited = -stop.wait * H.spread * random(h);
  h.waited += s.dt;
  if (!h.acted && h.waited >= Math.min(1, stop.wait / 2)) {
    h.acted = true;
    if (stop.act === 'lamp' && s.lit(stop.room)) out.acts.push({ type: 'lamp', room: stop.room });
    if (stop.act === 'light' && !s.lit(stop.room)) out.acts.push({ type: 'lamp', room: stop.room });
    if (stop.act === 'chair') out.acts.push({ type: 'chair' });
    if (stop.act === 'front') out.acts.push({ type: 'door', id: 'front', open: true });
  }
  if (h.waited < stop.wait) return;
  h.leg++;
  h.waited = 0;
  h.sent = h.acted = false;
}

/** A létra aljánál megáll, felmászik, a nyílásból körbevilágít, és lejön. Akit fent meglát, azt nézi, aztán lent tereli. */
function peek(h: Hunter, s: Senses, ground: Ground, out: Orders, aware: boolean): void {
  const { at, before, up, look, stare, down } = H.peek, { player } = s;
  out.face = { x: at.x, z: at.z - 1 };
  if (!h.peeked) {
    if (!player.above && !player.climbing) { enter(h, 'walk'); return; }
    if (!h.sent) { out.path = ground.route(s, at); h.sent = true; return; }
    // Aki épp a létrán jön lefelé, azt megvárja.
    if (!s.arrived || player.climbing || (h.waited += s.dt) < before) return;
    h.peeked = true;
    h.waited = h.alarm = 0;
  }
  h.waited += s.dt;
  if (aware && !h.alarm) h.alarm = h.waited;
  const top = h.alarm ? h.alarm + stare : up + look;
  out.climb = h.waited < up ? h.waited / up : Math.max(0, 1 - Math.max(0, h.waited - top) / down);
  out.raise = true;
  out.sweep = !h.alarm && out.climb === 1;
  out.stare = h.alarm > 0 && out.climb === 1;
  if (h.waited < top + down) return;
  enter(h, h.alarm ? 'herd' : 'walk');
  h.unseen = 0;
}

function skipRoom(h: Hunter, room: string): void { while (H.route[h.leg]?.room === room) h.leg++; }
function skipStop(h: Hunter, act: 'front'): void { const at = H.route.findIndex((stop) => stop.act === act); if (h.leg <= at) h.leg = at + 1; }

/** Lassan Dani felé megy, de úgy, hogy a bejárat felé vezető út szabad maradjon. */
function herd(h: Hunter, s: Senses, ground: Ground, out: Orders, aware: boolean): void {
  const { player } = s;
  // Aki előle menekült fel a padlásra, ahhoz benéz.
  if (player.above && !h.peeked) { enter(h, 'peek'); return; }
  out.pace = H.herd;
  out.raise = out.stare = aware;
  out.face = h.spot;
  out.leaveOpen = exitDoors(roomAt(player.x, player.z));
  if (h.unseen >= H.lose) { enter(h, 'listen'); return; }
  if (s.arrived && aware) h.stuck += s.dt;
  if ((h.replan -= s.dt) > 0) return;
  h.replan = H.replan;
  const distance = between(s, h.spot);
  // Akit nem lát, azt ott keresi, ahol utoljára látta. Aki nem mozdul, ahhoz a végén odamegy.
  if (!aware || distance < H.close || h.stuck >= H.standoff) { out.path = ground.route(s, h.spot); return; }
  const path = ground.route(s, player), from = [{ x: s.x, z: s.z }, ...path];
  for (let i = path.length; i > 0; i--) {
    const a = from[i - 1]!, b = from[i]!, steps = Math.max(1, Math.ceil(between(a, b) / 0.5));
    for (let k = steps; k > 0; k--) {
      const p = { x: a.x + ((b.x - a.x) * k) / steps, z: a.z + ((b.z - a.z) * k) / steps };
      if (between(p, player) < H.keep || !ground.leaves(player, p)) continue;
      out.path = [...path.slice(0, i - 1), p];
      return;
    }
  }
  if (ground.leaves(player, s)) { out.path = []; return; }
  // Ha félre kell állnia, azt végig is csinálja, különben az ajtóban toporogna.
  const aside = ground.aside(player, s);
  h.replan = H.stepAside;
  out.path = ground.route(s, aside ?? h.spot);
}

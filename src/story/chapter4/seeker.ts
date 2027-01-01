import { CHAPTER4 } from '../../config';
import { type Point, sees } from '../chapter3/hunter';

const { chase: C } = CHAPTER4;

/** Gábor keresése az udvaron (SPEC-4 6.9): a 3. fejezet szemével lát, de nem terel és nem hallgatózik. Nem ismeri a látványt; a testét a `sequences/ChaseScene.ts` mozgatja. */
export type SeekerState = 'search' | 'approach' | 'look' | 'lured' | 'leaving' | 'gone';
/** Dani, ahogy Gábor elől nézve van. `inside`: épületben, ahová nem lát be. */
export interface Runaway extends Point { phone: boolean; inside: boolean; gait: keyof typeof C.hear | undefined }
export interface SeekerSenses extends Point {
  dt: number;
  /** Merre világít; 0: +Z felé. */
  yaw: number;
  arrived: boolean;
  player: Runaway;
  /** Szabad-e a rálátás Danira. Csak akkor kérdezi, ha a távolság és a szög is jó. */
  clear: () => boolean;
}
export type SeekerAct = 'caught' | 'flash' | 'lamp' | 'over';
export interface SeekerOrders {
  /** Új út; `undefined`: marad a régi. */
  path: Point[] | undefined;
  pace: number;
  /** Álló helyzetben efelé fordul. */
  face: Point | undefined;
  /** Körbevilágít. */
  sweep: boolean;
  /** Danira világít. */
  stare: boolean;
  acts: SeekerAct[];
}
export interface Seeker {
  state: SeekerState;
  /** Az egész jelenet órája, és a mostani próbálkozásé. */
  time: number;
  tried: number;
  attempt: number;
  leg: number;
  waited: number;
  sent: boolean;
  /** Ahol Danit utoljára látta vagy hallotta. */
  spot: Point;
  noticed: number;
  unseen: number;
  replan: number;
  flashed: boolean;
}

export const createSeeker = (): Seeker => ({ state: 'search', time: 0, tried: 0, attempt: 1, leg: 0, waited: 0, sent: false, spot: { ...C.route[0].at }, noticed: 0, unseen: Infinity, replan: 0, flashed: false });

/** Dani újra a konténer sarkánál van, Gábor pedig elölről kezdi. Az idő nem indul újra. */
export function retry(k: Seeker): void {
  k.attempt++;
  k.tried = k.noticed = 0;
  k.leg = 0;
  if (k.state !== 'leaving' && k.state !== 'gone') enter(k, 'search');
}

function enter(k: Seeker, state: SeekerState): void {
  k.state = state;
  k.waited = k.replan = 0;
  k.sent = false;
  k.unseen = Infinity;
}

const between = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Hány fokra van az aknatorony attól, amerre Gábor néz. */
function aside(s: Point & { yaw: number }): number {
  const by = Math.atan2(C.lamp.at.x - s.x, C.lamp.at.z - s.z) - s.yaw;
  return Math.abs((Math.atan2(Math.sin(by), Math.cos(by)) * 180) / Math.PI);
}

export function stepSeeker(k: Seeker, s: SeekerSenses, route: (from: Point, to: Point) => Point[]): SeekerOrders {
  const { dt, player } = s, out: SeekerOrders = { path: undefined, pace: C.pace.search, face: undefined, sweep: false, stare: false, acts: [] };
  if (k.state === 'gone') return out;
  k.time += dt;
  k.tried += dt;
  if (k.state !== 'leaving' && k.time >= C.limit) { enter(k, 'leaving'); out.acts.push('over'); }
  const send = (to: Point) => { if (!k.sent) { out.path = route(s, to); k.sent = true; return false; } return s.arrived; };
  if (k.state === 'leaving') {
    out.pace = C.pace.leave;
    if (send(C.plow)) k.state = 'gone';
    return out;
  }
  // Nem az útjába esik: különben úgy tűnne, mintha a fényhez indult volna.
  if (!k.flashed && k.attempt === 1 && k.tried >= C.lamp.flashAt && aside(s) > C.lamp.aside) { k.flashed = true; out.acts.push('flash'); }
  if (k.state !== 'lured' && k.attempt >= C.tries && k.tried >= C.lamp.lureAt) { enter(k, 'lured'); out.acts.push('lamp'); }
  if (k.state === 'lured') {
    // Csak a lámpást keresi: Danira innen már nem figyel.
    out.pace = C.pace.lured;
    out.face = C.lamp.at;
    out.sweep = send(C.lamp.stand);
    return out;
  }

  // Az utolsó próbálkozáskor már nem találja meg, mielőtt a lámpa kigyullad.
  const watching = k.tried > C.grace && k.attempt < C.tries && !player.inside;
  const seen = watching && sees(s, s.yaw, { x: player.x, z: player.z, phone: player.phone, hidden: false }, s.clear, C.sight);
  k.noticed = seen ? Math.min(C.sight.notice, k.noticed + dt) : Math.max(0, k.noticed - dt);
  const aware = seen && k.noticed >= C.sight.notice, heard = watching && player.gait !== undefined && between(s, player) < C.hear[player.gait] && s.clear();
  if (aware || heard) k.spot = { x: player.x, z: player.z };
  if (aware) { if (k.state !== 'approach') enter(k, 'approach'); k.unseen = 0; } else k.unseen += dt;
  if (aware && between(s, player) < C.catch) { out.acts.push('caught'); return out; }
  if (heard && k.state === 'search') enter(k, 'look');

  if (k.state === 'approach') {
    out.pace = C.pace.approach;
    out.stare = aware;
    out.face = k.spot;
    if (k.unseen >= C.lose) enter(k, 'search');
    else if ((k.replan -= dt) <= 0) { k.replan = C.replan; out.path = route(s, k.spot); }
    else out.sweep = !aware && s.arrived;
    return out;
  }
  if (k.state === 'look') {
    // Amit hallott, oda csak odavilágít.
    if (!k.sent) out.path = [];
    k.sent = true;
    out.face = k.spot;
    if ((k.waited += dt) >= C.listen) enter(k, 'search');
    return out;
  }
  const stop = C.route[k.leg % C.route.length]!;
  if (!send(stop.at)) return out;
  out.face = stop.face;
  out.sweep = true;
  if ((k.waited += dt) >= stop.wait) { k.leg++; k.waited = 0; k.sent = false; }
  return out;
}

import { CHAPTER4, GROUND, MINE as M, PLAYER } from '../../config';
import type { Box } from '../layout';
import { bumps } from '../random';

/** A bányaüzem felületei. A `null` oldal nem látszik, ezért nem készül el. */
export type ShellKind = 'brick' | 'plaster' | 'concrete' | 'steel' | 'panel' | 'snow';
type Range = readonly [number, number];
export interface Hole { u: Range; v: Range; /** Üveg van benne: átlátni, de átmenni nem lehet. */ glass?: boolean }
/**
 * Tengelyre merőleges fal vagy födém. Az `u` és a `v` a másik két tengely: X-re merőlegesnél Z és Y, Y-ra merőlegesnél X és Z, Z-re merőlegesnél X és Y.
 * `low` és `high`: a kisebb és a nagyobb koordinátájú oldal anyaga; `edge`: a nyílások bélése, `rim` esetén a széle is.
 */
export interface Panel { axis: 'x' | 'y' | 'z'; at: Range; u: Range; v: Range; low: ShellKind | null; high: ShellKind | null; edge: ShellKind; holes?: readonly Hole[]; rim?: boolean; /** Nem ütközik: csak látvány. */ ghost?: boolean }

const { plant: P, stairs: S, container: C, pumps: G, compressor: K, windows: W, road: R, yard: Y, gate, doors } = M;
const level = GROUND.level, T = P.wall, H = P.partition / 2;
const doorHole = (id: string): Hole => {
  const d = doors.find((x) => x.id === id)!, mid = d.wall === 'x' ? d.x : d.z, y = d.y ?? 0;
  return { u: [mid - d.width / 2, mid + d.width / 2], v: [y, y + d.height] };
};

/** Az épületek falai, padlói és tetői. */
export function minePanels(): Panel[] {
  const { x0, x1, z0, z1 } = P, ix0 = x0 + T, ix1 = x1 - T, iz0 = z0 + T, iz1 = z1 - T, U = P.upperFrom, e = P.eave;
  const wide: Range = [ix0, ix1], deep: Range = [iz0, iz1], win = (w: { x0: number; x1: number; y0: number; y1: number }): Hole => ({ u: [w.x0, w.x1], v: [w.y0, w.y1], glass: true });
  const plant: Panel[] = [
    { axis: 'z', at: [iz1, z1], u: [x0, x1], v: [level, P.upper], low: 'plaster', high: 'brick', edge: 'plaster', holes: [win(W.lamps), doorHole('mine-front'), win(W.guard)] },
    { axis: 'z', at: [z0, iz0], u: [x0, x1], v: [level, P.upper], low: 'brick', high: 'plaster', edge: 'plaster' },
    { axis: 'x', at: [x0, ix0], u: [z0, z1], v: [level, P.upper], low: 'brick', high: 'plaster', edge: 'plaster' },
    { axis: 'x', at: [ix1, x1], u: [z0, z1], v: [level, P.upperCeiling], low: 'plaster', high: 'brick', edge: 'plaster' },
    { axis: 'z', at: [iz1, z1], u: [U, x1], v: [P.upper, P.upperCeiling], low: 'plaster', high: 'brick', edge: 'plaster', holes: [win(W.dispatch)] },
    { axis: 'z', at: [z0, iz0], u: [U, x1], v: [P.upper, P.upperCeiling], low: 'brick', high: 'plaster', edge: 'plaster' },
    { axis: 'x', at: [U, U + T], u: [z0, z1], v: [P.upper, P.upperCeiling], low: 'brick', high: 'plaster', edge: 'plaster' },
    { axis: 'y', at: [-0.12, 0], u: wide, v: deep, low: null, high: 'concrete', edge: 'concrete' },
    { axis: 'y', at: [P.ceiling, P.upper], u: [ix0, U], v: deep, low: 'plaster', high: null, edge: 'plaster' },
    { axis: 'y', at: [P.ceiling, P.upper], u: [U, ix1], v: deep, low: 'plaster', high: 'concrete', edge: 'plaster', holes: [{ u: [S.open, S.x1], v: [S.z0, S.z1] }] },
    { axis: 'y', at: [P.upper, P.upper + 0.14], u: [x0 - e, U], v: [z0 - e, z1 + e], low: 'concrete', high: 'snow', edge: 'concrete', rim: true },
    { axis: 'y', at: [P.upperCeiling, P.upperCeiling + P.roof], u: [U - e, x1 + e], v: [z0 - e, z1 + e], low: 'plaster', high: 'snow', edge: 'concrete', rim: true },
    { axis: 'x', at: [P.lampRoom - H, P.lampRoom + H], u: deep, v: [0, P.ceiling], low: 'plaster', high: 'plaster', edge: 'plaster', holes: [doorHole('mine-lamps'), { u: [W.issue.z0, W.issue.z1], v: [W.issue.y0, W.issue.y1], glass: true }] },
    { axis: 'x', at: [P.guard - H, P.guard + H], u: deep, v: [0, P.ceiling], low: 'plaster', high: 'plaster', edge: 'plaster', holes: [{ u: [S.z0, S.z1], v: [0, 2.35] }, doorHole('mine-guard')] },
    { axis: 'z', at: [P.stairs - H, P.stairs + H], u: [P.guard + H, ix1], v: [0, P.ceiling], low: 'plaster', high: 'plaster', edge: 'plaster' },
    { axis: 'z', at: [P.stairs - H, P.stairs + H], u: [U + T, ix1], v: [P.upper, P.upperCeiling], low: 'plaster', high: 'plaster', edge: 'plaster', holes: [doorHole('mine-dispatch')] },
  ];
  const t = C.wall, box: Panel[] = [
    { axis: 'z', at: [C.z0, C.z0 + t], u: [C.x0, C.x1], v: [-0.14, C.ceiling], low: 'steel', high: 'panel', edge: 'steel', holes: [win(W.container), doorHole('mine-container')] },
    { axis: 'z', at: [C.z1 - t, C.z1], u: [C.x0, C.x1], v: [-0.14, C.ceiling], low: 'panel', high: 'steel', edge: 'steel' },
    { axis: 'x', at: [C.x0, C.x0 + t], u: [C.z0, C.z1], v: [-0.14, C.ceiling], low: 'steel', high: 'panel', edge: 'steel' },
    { axis: 'x', at: [C.x1 - t, C.x1], u: [C.z0, C.z1], v: [-0.14, C.ceiling], low: 'panel', high: 'steel', edge: 'steel' },
    { axis: 'y', at: [-0.14, 0], u: [C.x0 + t, C.x1 - t], v: [C.z0 + t, C.z1 - t], low: null, high: 'panel', edge: 'steel' },
    { axis: 'y', at: [C.ceiling, C.ceiling + C.roof], u: [C.x0 - 0.04, C.x1 + 0.04], v: [C.z0 - 0.04, C.z1 + 0.04], low: 'panel', high: 'snow', edge: 'steel', rim: true },
  ];
  const k = K.wall, small = (b: { x0: number; x1: number; z0: number; z1: number }, top: number, inner: ShellKind | null, wall: number, holes: readonly Hole[] = []): Panel[] => [
    { axis: 'x', at: [b.x0, b.x0 + wall], u: [b.z0, b.z1], v: [level, top], low: 'brick', high: inner, edge: 'brick', holes },
    { axis: 'x', at: [b.x1 - wall, b.x1], u: [b.z0, b.z1], v: [level, top], low: inner, high: 'brick', edge: 'brick' },
    { axis: 'z', at: [b.z0, b.z0 + wall], u: [b.x0, b.x1], v: [level, top], low: 'brick', high: inner, edge: 'brick' },
    { axis: 'z', at: [b.z1 - wall, b.z1], u: [b.x0, b.x1], v: [level, top], low: inner, high: 'brick', edge: 'brick' },
    { axis: 'y', at: [top, top + 0.24], u: [b.x0 - e, b.x1 + e], v: [b.z0 - e, b.z1 + e], low: inner ?? 'concrete', high: 'snow', edge: 'concrete', rim: true },
  ];
  return [...plant, ...box, ...small(G, G.height, null, 0.3), ...small(K, K.ceiling, 'plaster', k, [doorHole('mine-compressor')]),
    { axis: 'y', at: [-0.12, 0], u: [K.x0 + k, K.x1 - k], v: [K.z0 + k, K.z1 - k], low: null, high: 'concrete', edge: 'concrete' }];
}

const cuts = (range: Range, holes: readonly Range[]): number[] => [...new Set([range[0], ...holes.flat().filter((c) => c > range[0] && c < range[1]), range[1]])].sort((p, q) => p - q);
/** A panel téglalapokra bontva, a nyílások nélkül. */
export function panelTiles({ u, v, holes = [] }: Panel): { u: Range; v: Range }[] {
  const us = cuts(u, holes.map((h) => h.u)), vs = cuts(v, holes.map((h) => h.v)), out: { u: Range; v: Range }[] = [];
  for (let i = 1; i < us.length; i++) for (let j = 1; j < vs.length; j++) {
    const [a, b, c, d] = [us[i - 1]!, us[i]!, vs[j - 1]!, vs[j]!], cu = (a + b) / 2, cv = (c + d) / 2;
    if (!holes.some((h) => cu > h.u[0] && cu < h.u[1] && cv > h.v[0] && cv < h.v[1])) out.push({ u: [a, b], v: [c, d] });
  }
  return out;
}
const toBox = (axis: Panel['axis'], at: Range, u: Range, v: Range): Box =>
  axis === 'x' ? { x0: at[0], x1: at[1], z0: u[0], z1: u[1], y0: v[0], y1: v[1] } : axis === 'y' ? { y0: at[0], y1: at[1], x0: u[0], x1: u[1], z0: v[0], z1: v[1] } : { z0: at[0], z1: at[1], x0: u[0], x1: u[1], y0: v[0], y1: v[1] };

/** Az üvegtáblák a nyílásokban. */
export const mineGlass = (): Box[] => minePanels().flatMap((p) => (p.holes ?? []).filter((h) => h.glass).map((h) => { const mid = (p.at[0] + p.at[1]) / 2; return toBox(p.axis, [mid - 0.008, mid + 0.008], h.u, h.v); }));

/** A lépcsőfokok; az utolsó már a födém. */
export function stairBoxes(): Box[] {
  const run = (S.x1 - S.x0) / (S.count - 1), rise = P.upper / S.count;
  return Array.from({ length: S.count - 1 }, (_, i) => ({ x0: S.x0 + i * run, x1: S.x0 + (i + 1) * run, y0: Math.max(0, (i - 1) * rise), y1: (i + 1) * rise, z0: S.z0, z1: S.z1 }));
}
/** A bejáratok előtti fokok. */
export const doorSteps = (): Box[] => M.steps.map((s) => ({ ...s, y0: level, y1: level / 2 }));

/** Az erdei út közepének Z helye; a kapunál egyenes. */
export function mineRoad(x: number): number {
  const s = Math.max(0, (gate.x - x) / 90);
  return gate.z + R.bend * Math.sin(s * R.turns * Math.PI) * Math.min(1, s * 1.4);
}

const bell = (d: number, width: number) => Math.exp(-((d / width) ** 2));
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const BUILT = [P, C, G, K];
/** Milyen messze van a pont a téglalaptól; benne 0. */
const gap = (b: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));

/** A hó magassága a `GROUND.level` fölött: letúrt út két gerinccel, letúrt udvar, körülötte érintetlen erdő. */
export function mineSnow(x: number, z: number): number {
  const off = z - mineRoad(x), side = Math.abs(off), fine = bumps(x * 2.7, z * 2.7), soft = bumps(x * 0.45 + 9, z * 0.45);
  const wander = 0.08 * (bumps(x * 0.3, 17) - 0.5), beyond = smooth(R.half + 0.3, R.half + 1.9, side);
  // Az út: a hókotró két nyoma, a kitolt gerinc, azon túl a mély hó.
  let road = 0.035 + 0.03 * fine * (1 - beyond) - 0.045 * (bell(off - R.ruts - wander, 0.17) + bell(off + R.ruts - wander, 0.17));
  road += (0.42 * (0.65 + 0.7 * soft) + 0.09 * fine) * bell(side - R.ridge, 0.55) + beyond * (0.24 + 0.34 * soft + 0.05 * fine) + 0.06 * Math.max(0, side - 7) * (0.5 + 0.8 * soft);
  const inside = Math.min(x - Y.x0, Y.x1 - x, z - Y.z0, Y.z1 - z);
  if (inside < -6) return Math.max(0.004, road);
  // Az udvar: a letolt hó a kerítés mentén áll, a kapuban nem.
  const near = Math.min(...BUILT.map((b) => gap(b, x, z))), open = near <= 0 ? 0 : smooth(0.1, 1.6, near), pass = side < R.half + 0.2 && x < Y.x0 + 3 ? 0 : 1;
  const heap = pass * open * (0.5 * (0.55 + 0.9 * soft) + 0.08 * fine) * bell(inside - 0.9, 0.95), wild = smooth(0.4, -2.2, inside) * (0.25 + 0.4 * soft);
  const foot = open < 1 && near > 0 ? 0.05 * (1 - smooth(0, 0.7, near)) * soft : 0;
  const yard = 0.02 + 0.03 * fine * open + 0.025 * soft + heap + wild * pass + foot;
  const t = smooth(-1.5, 1.5, x - Y.x0);
  return Math.max(0.004, x < Y.x0 + 1.5 ? road * (1 - t) + yard * t : yard);
}

/** Láthatatlan falak pontjai az út két oldalán. */
export const roadSides = (): { x: number; z: number }[][] => [-1, 1].map((s) => {
  const out: { x: number; z: number }[] = [];
  for (let x = R.back; x < gate.x; x += 1.5) out.push({ x, z: mineRoad(x) + s * R.walk });
  out.push({ x: gate.x, z: gate.z + s * gate.width / 2 });
  return out;
});

/** Egy csille a síneken. Az első elszabadul, ezért a doboza a `Mine`-é. */
export const cartBox = (x: number): Box => ({ x0: x - 0.95, x1: x + 0.95, y0: level, y1: 1.05, z0: M.rails.z - 0.5, z1: M.rails.z + 0.5 });

/** Az álló hókotró. Elhajthat, ezért a doboza a `Mine`-é. */
export const plowBoxes = (): Box[] => [-1.7, -0.6, 0.5, 1.6].map((d) => {
  const { plow } = M, a = (plow.yawDeg * Math.PI) / 180, x = plow.x + Math.sin(a) * d, z = plow.z + Math.cos(a) * d;
  return { x0: x - 1, x1: x + 1, y0: level, y1: level + 2, z0: z - 1, z1: z + 1 };
});

/** Minden, ami nem mozog és ütközik, dobozokban; az út oldalfalai nélkül. */
export function mineSolids(): Box[] {
  const { x0, x1, z0, z1 } = Y, top = level + 3, { tower: O, rails: L, lamp } = M, half = gate.width / 2;
  const walls = minePanels().filter((p) => !p.ghost).flatMap((p) => panelTiles(p).map((t) => toBox(p.axis, p.at, t.u, t.v)));
  return [
    { x0: R.back - 4, x1: x1 + 4, y0: level - 0.3, y1: level, z0: -30, z1: 30 }, ...walls, ...mineGlass(), ...stairBoxes(), ...doorSteps(),
    { x0, x1, y0: level, y1: top, z0: z0 - 0.3, z1: z0 + 0.35 }, { x0, x1, y0: level, y1: top, z0: z1 - 0.35, z1: z1 + 0.3 }, { x0: x1 - 0.35, x1: x1 + 0.3, y0: level, y1: top, z0, z1 },
    { x0: x0 - 0.1, x1: x0 + 0.35, y0: level, y1: top, z0, z1: gate.z - half }, { x0: x0 - 0.1, x1: x0 + 0.35, y0: level, y1: top, z0: gate.z + half, z1 },
    // Az aknatorony lába közé nem lehet bemenni; a csillék, az ütközőbak.
    { x0: O.x - O.base - 0.2, x1: O.x + O.base + 0.2, y0: level, y1: top, z0: O.z - O.base - 0.2, z1: O.z + O.base + 0.2 },
    ...L.carts.slice(1).map(([x]) => cartBox(x)),
    { x0: L.bumper - 0.35, x1: L.bumper + 0.2, y0: level, y1: 0.7, z0: L.z - 0.55, z1: L.z + 0.55 },
    { x0: lamp.x - 0.14, x1: lamp.x + 0.14, y0: level, y1: top, z0: lamp.z - 0.14, z1: lamp.z + 0.14 },
    ...M_TRESTLES.map(({ x, z }) => ({ x0: x - 0.3, x1: x + 0.3, y0: level, y1: top, z0: z - 0.3, z1: z + 0.3 })),
  ];
}

/** A csőhíd bakjainak helye. */
export const M_TRESTLES: readonly { x: number; z: number; along: 'x' | 'z' }[] = (() => {
  const out: { x: number; z: number; along: 'x' | 'z' }[] = [], { path, trestle } = M.bridge;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1]!, [bx, bz] = path[i]!, length = Math.hypot(bx - ax, bz - az), n = Math.floor(length / trestle);
    for (let k = 1; k <= n; k++) { const t = (k - 0.35) / n; out.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, along: ax === bx ? 'z' : 'x' }); }
  }
  return out;
})();

export const atMine = (x: number): boolean => x > M.from;
export const PLANT_ROOM = 'mine:plant', DISPATCH_ROOM = 'mine:dispatch', CONTAINER_ROOM = 'mine:container', COMPRESSOR_ROOM = 'mine:compressor';
const within = (b: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number, t: number) => x > b.x0 + t && x < b.x1 - t && z > b.z0 + t && z < b.z1 - t;
/** Melyik épületben van a pont; a szabadban üres. A lépcső és az emeleti előtér az üzemépületé, a pecsétes ajtón túl a diszpécserszoba van. */
export function mineRoom(x: number, z: number, y: number): string | undefined {
  // A fal vastagságának a fele már bent van: az ajtóban állva sincs szélfúvás.
  if (within(P, x, z, T / 2)) return y > P.ceiling && x > P.upperFrom ? (z > P.stairs ? DISPATCH_ROOM : PLANT_ROOM) : y < P.ceiling + 0.2 ? PLANT_ROOM : undefined;
  if (within(C, x, z, 0)) return CONTAINER_ROOM;
  return within(K, x, z, K.wall / 2) ? COMPRESSOR_ROOM : undefined;
}
/** Az ajtaján innen még nem bújt el: kintről rálátni, és az ajtó sem csukódhat be. */
export const onDoorstep = (p: { x: number; z: number }): boolean => p.x < K.x0 + K.wall / 2 + CHAPTER4.visit.inside && within(K, p.x, p.z, K.wall / 2);
export const onStairs = (x: number, z: number): boolean => x > S.x0 && x < S.x1 && z > S.z0 - 0.1 && z < S.z1 + 0.05;

/** A padló vagy a hó magassága, ahová a játékos kerül. */
export function mineFloor(x: number, z: number, y = 0): number {
  const room = mineRoom(x, z, y);
  if (room === undefined) return M.steps.some((s) => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) ? level / 2 : level;
  if (room === DISPATCH_ROOM) return P.upper;
  if (room !== PLANT_ROOM) return 0;
  if (y > PLAYER.stepHeight / 2 && onStairs(x, z)) return Math.min(P.upper, Math.ceil(((x - S.x0) / (S.x1 - S.x0)) * (S.count - 1)) * (P.upper / S.count));
  return y > P.ceiling ? P.upper : 0;
}

import { CELLAR as C, HOUSE, TUNNEL as T } from '../config';

const { hut, stairs: S, landing: L, passage: P, room: R, hole: H } = C, OUT = -HOUSE.outerWall / 2;

/** A lejáró belső széle, a pihenő és a pince padlójának magassága. */
export const SHAFT = { x0: hut.x0 + hut.wall, x1: hut.x1 - hut.wall, z0: hut.z0 + hut.wall, z1: OUT } as const;
export const LANDING_Y = -S.first * S.rise, FLOOR_Y = -(S.first + S.second) * S.rise;
/** Ahol a lépcső a pihenőhöz ér, illetve ahol a második kar végén a pince padlója kezdődik. */
export const LANDING_Z = S.from - (S.first - 1) * S.run, FOOT_Z = LANDING_Z + (S.second - 1) * S.run;
/** A táró eleje: a pincefal túlsó oldala. */
const Z0 = R.z1, BEND = (T.bendDeg * Math.PI) / 180, ARC = T.radius * BEND, CX = T.x - T.radius, CZ = Z0 + T.straight;
const COS = Math.cos(BEND), SIN = Math.sin(BEND), EX = CX + T.radius * COS, EZ = CZ + T.radius * SIN;

export interface TunnelPoint { x: number; z: number; /** Merre visz a táró; 0 = dél, a kanyarban nyugat felé fordul. */ yaw: number }
/** A táró egy pontja: `s` méterre a kibontott faltól, `off` méterrel a középvonal bal, keleti oldalán. */
export function tunnelAt(s: number, off = 0): TunnelPoint {
  if (s <= T.straight) return { x: T.x + off, z: Z0 + s, yaw: 0 };
  const a = Math.min(BEND, (s - T.straight) / T.radius), rest = Math.max(0, s - T.straight - ARC), cos = Math.cos(a), sin = Math.sin(a), r = T.radius + off;
  return { x: CX + r * cos - rest * sin, z: CZ + r * sin + rest * cos, yaw: -a };
}

/** A `tunnelAt` fordítottja. */
export function alongTunnel(x: number, z: number): { s: number; off: number } {
  if (z <= CZ) return { s: z - Z0, off: x - T.x };
  const vx = x - CX, vz = z - CZ, a = Math.atan2(vz, vx);
  if (a <= BEND) return { s: T.straight + T.radius * a, off: Math.hypot(vx, vz) - T.radius };
  return { s: T.straight + ARC - (x - EX) * SIN + (z - EZ) * COS, off: (x - EX) * COS + (z - EZ) * SIN };
}

export const tunnelFloor = (s: number): number => FLOOR_Y - T.slope * Math.max(0, s - 1);

/** A föld alatti magasságban van-e. */
export const sunken = (y: number): boolean => y < C.under;
/** A lejáróban, a lépcső fölött: itt az alaprajz dönt, akármilyen magasan van a szem. */
export const inShaft = (x: number, z: number): boolean => x > hut.x0 && x < hut.x1 && z < OUT && z > hut.z0;
/** A lépcsőt, a pincét vagy a tárót méri-e ez a pont. */
export const below = (x: number, z: number, y: number): boolean => sunken(y) || inShaft(x, z);
/** A pihenőfülke: a táró egyenes szakaszán van, ezért a határai tengelyirányúak. A `mouth` a táró fala, a `back` a hátfal. */
const N = T.niche;
export const NICHE = { from: N.s - N.width / 2, to: N.s + N.width / 2, z0: Z0 + N.s - N.width / 2, z1: Z0 + N.s + N.width / 2, z: Z0 + N.s, mouth: T.x - T.half, back: T.x - T.half - N.depth, floor: tunnelFloor(N.s) } as const;
export const inNiche = (x: number, z: number): boolean => x < NICHE.mouth && z > NICHE.z0 && z < NICHE.z1;

/** A kibontott falon túl. */
export const inTunnel = (x: number, z: number, y: number): boolean => sunken(y) && z > R.z1 && alongTunnel(x, z).s > 0;

/** A lépcső, a pince és a táró padlója. */
export function cellarFloor(x: number, z: number): number {
  if (z > R.z1 + C.wall) return tunnelFloor(alongTunnel(x, z).s);
  if (z > R.z1) return FLOOR_Y + H.sill;
  if (z >= FOOT_Z) return x < P.x0 - 0.12 && z < OUT ? stepDown(z) : FLOOR_Y;
  if (z <= LANDING_Z) return LANDING_Y;
  return x < P.x0 - 0.12 ? stepDown(z) : LANDING_Y - S.rise * (Math.floor((z - LANDING_Z) / S.run + 1e-6) + 1);
}
/** Az első kar egyik foka. */
const stepDown = (z: number): number => (z >= S.from ? 0 : -S.rise * (Math.floor((S.from - z) / S.run + 1e-6) + 1));

/** A lejáró tetejének belső síkja. */
export const hutRoof = (z: number): number => hut.high + ((hut.low - hut.high) * (SHAFT.z1 - z)) / (SHAFT.z1 - SHAFT.z0);
/** A második kar és a folyosó mennyezete. */
export function passageCeiling(z: number): number {
  const low = FLOOR_Y + P.height, t = Math.min(1, Math.max(0, (z - LANDING_Z) / (P.bend - LANDING_Z)));
  return L.ceiling + (low - L.ceiling) * t;
}
/** A boltozat magassága a pince padlójától. */
export function vaultAt(x: number): number {
  const half = (R.x1 - R.x0) / 2, rise = R.crown - R.spring, r = (half * half + rise * rise) / (2 * rise), d = x - (R.x0 + R.x1) / 2;
  return R.crown - r + Math.sqrt(Math.max(0, r * r - d * d));
}

/** Legfeljebb ilyen magasan lehet Dani szeme a padlótól: a boltozat vállánál és a kibontott falnál lehajol. */
export function cellarHeadroom(x: number, z: number, y: number): number {
  if (!sunken(y) || z < R.z0) return Infinity;
  if (z < R.z1) return vaultAt(x) - C.clearance;
  return z < R.z1 + C.wall ? H.height - H.sill - C.clearance : inNiche(x, z) ? N.height - C.clearance : Infinity;
}

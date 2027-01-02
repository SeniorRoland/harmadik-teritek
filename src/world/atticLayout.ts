import { ATTIC as A, HOUSE, LADDER, PLAYER } from '../config';
import { MODELS } from '../core/assetManifest';
import type { Box } from './layout';
import { LOFT, roomAt } from './rooms';

const MID = HOUSE.depth / 2;

/** A tető belső síkjának magassága a padlás padlójától. */
export const roofAt = (z: number): number => A.ridge * (1 - Math.abs(z - MID) / A.half);

/** Legfeljebb ilyen magasan lehet Dani szeme. A padláson kívül nincs korlát. */
export function headroom(x: number, z: number, y: number): number {
  if (roomAt(x, z, y) !== LOFT) return Infinity;
  const off = Math.abs(z - MID), { from, headroom: under } = A.purlin;
  return Math.max(A.minEye, Math.min(PLAYER.eyeHeight, roofAt(z) - A.clearance, off > from ? under : Infinity));
}

/** A padlás padlójától mért doboz a világban. */
export const loft = (b: Box): Box => ({ ...b, y0: b.y0 + A.rise, y1: b.y1 + A.rise });
const standing = (p: { x: number; z: number }, [w, h, d]: readonly [number, number, number], y = 0): Box =>
  ({ x0: p.x - w / 2, x1: p.x + w / 2, y0: y, y1: y + h, z0: p.z - d / 2, z1: p.z + d / 2 });

export type LoftModel = keyof typeof A.models;
export const LOFT_MODELS = Object.keys(A.models) as LoftModel[];
/** Egy letöltött modell befoglaló doboza a fordulatával együtt. */
export function loftModelBox(id: LoftModel): Box {
  const p = A.models[id], [w, h, d] = MODELS[id].size, c = Math.abs(Math.cos((p.yaw * Math.PI) / 180)), s = Math.abs(Math.sin((p.yaw * Math.PI) / 180));
  return standing(p, [w * c + d * s, h, w * s + d * c], p.y);
}

const { box: B } = A;
/** A doboz, a láda, amelyen áll, és amit nyitva mutat. A ház alaprajza szerint. */
export const lockBox: Box = standing(B, B.size, B.stand);
export const boxStand: Box = standing(B, [0.6, B.stand, 0.4]);

/** Aminek neki lehet menni. A két szélen láthatatlan határ: beljebb már csak hason férne el. */
export function atticSolids(): Box[] {
  const { hatch, chimney, smoker, limit } = A, r = PLAYER.capsuleRadius, z0 = MID - limit - r, z1 = MID + limit + r, wall = { y0: 0, y1: 2 };
  return [
    { x0: 0, x1: HOUSE.width, y0: -0.2, y1: 0, z0: 0, z1: HOUSE.depth },
    { x0: 0, x1: HOUSE.width, ...wall, z0: 0, z1: z0 }, { x0: 0, x1: HOUSE.width, ...wall, z0: z1, z1: HOUSE.depth },
    { x0: -0.2, x1: 0, ...wall, z0: 0, z1: HOUSE.depth }, { x0: HOUSE.width, x1: HOUSE.width + 0.2, ...wall, z0: 0, z1: HOUSE.depth },
    { ...chimney, y0: 0, y1: A.ridge }, { ...smoker, y0: 0, y1: smoker.height },
    // A nyílásba nem lehet beleesni.
    { ...hatch, x0: hatch.x0 + 0.1, x1: hatch.x1 - 0.1, y0: 0, y1: 0.5 },
    ...Object.values(A.clutter).flatMap((c) => ('size' in c ? [standing(c, c.size)] : [])),
    ...LOFT_MODELS.filter((id) => A.models[id].solid).map(loftModelBox),
    standing(A.trunk, A.trunk.size), standing(A.chair, [0.86, 1, 0.8]), standing(A.cabinet, [0.95, 1.1, 0.5]), standing(A.sled, [0.9, 0.35, 0.4]), standing(A.carton, [0.55, 0.4, 0.42]), standing(A.crates, [0.8, 0.6, 0.42]),
    ...A.posts.flatMap((x) => [-1, 1].map((e) => standing({ x, z: MID + e * A.purlin.off }, [A.purlin.size, 2, A.purlin.size]))),
    boxStand, lockBox,
  ].map(loft);
}

/** A padlás célfelületei, a helyükön. */
export function atticTargets(): { thing: 'climbDown' | 'helmet' | 'box' | 'diary' | 'envelope' | 'chairDiary' | 'album'; box: Box }[] {
  const { hatch, helmet, album, chair } = A, b = lockBox, mid = (b.x0 + b.x1) / 2;
  const list = [
    { thing: 'climbDown' as const, box: { ...hatch, y0: 0, y1: 0.52 } },
    { thing: 'helmet' as const, box: standing(helmet, [0.3, 0.2, 0.32], helmet.y) },
    { thing: 'box' as const, box: { ...b, z0: b.z0 - 0.02 } },
    // Nyitott dobozban: jobbról a napló, balról a boríték, ahogy a gerinc felől látszik.
    { thing: 'diary' as const, box: { ...b, x0: b.x0 + 0.01, x1: mid + 0.02, y1: b.y1 + 0.02 } },
    { thing: 'envelope' as const, box: { ...b, x0: mid + 0.02, x1: b.x1 - 0.01, y1: b.y1 + 0.02 } },
    // A karosszék doboza takarná a naplót: az egész szék a célja.
    { thing: 'chairDiary' as const, box: standing(chair, [0.9, 0.7, 0.84], 0.34) },
    { thing: 'album' as const, box: standing(album, album.size, album.y) },
  ];
  return list.map(({ thing, box }) => ({ thing, box: loft(box) }));
}

/** A lehúzható létra célfelületei az előszobában: a panel és a zsinór, illetve a leengedett létra. */
export function ladderTargets(): { thing: 'ladder' | 'climb'; box: Box }[] {
  const { hatch } = A, { cord, solid } = LADDER, y = HOUSE.ceiling;
  return [
    { thing: 'ladder', box: { ...hatch, y0: y - 0.1, y1: y - 0.01 } },
    { thing: 'ladder', box: { x0: cord.x - 0.08, x1: cord.x + 0.08, z0: cord.z - 0.08, z1: cord.z + 0.08, y0: y - cord.length - 0.08, y1: y } },
    // A létra ferdén áll: két darab követi. A konyhaajtó előtt állva a szem nem eshet bele, különben az ajtó helyett mindig a létrát találná.
    { thing: 'climb', box: { x0: solid.x0, x1: solid.x1, y0: 0, y1: 1.35, z0: 5.15, z1: 5.85 } },
    { thing: 'climb', box: { x0: solid.x0, x1: solid.x1, y0: 1.35, y1: 2.7, z0: solid.z0 - PLAYER.capsuleRadius + 0.03, z1: 5.3 } },
  ];
}

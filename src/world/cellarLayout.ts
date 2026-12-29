import { BoxGeometry, BufferGeometry, Float32BufferAttribute, MathUtils, Matrix4 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELLAR as C, HOUSE, PLAYER, TUNNEL as T } from '../config';
import { boxesGeometry } from './boxes';
import { FLOOR_Y, FOOT_Z, LANDING_Y, LANDING_Z, NICHE, SHAFT, tunnelAt, tunnelFloor } from './cellarPlan';
import type { Box } from './layout';

const { stairs: S, landing: L, passage: P, room: R, hole: H, hut, wall: W } = C, UNDER = FLOOR_Y - 0.3, SLAB = -0.6, OUT = -HOUSE.outerWall / 2;
const thick = (b: Omit<Box, 'y0' | 'y1'>, y0 = UNDER, y1 = SLAB): Box => ({ ...b, y0, y1 });

/** A lépcsőfokok, fölülről lefelé. */
export function steps(): Box[] {
  const first = Array.from({ length: S.first }, (_, i) => ({ x0: SHAFT.x0, x1: SHAFT.x1, y0: UNDER, y1: -i * S.rise, z0: i ? S.from - i * S.run : S.from, z1: i ? S.from - (i - 1) * S.run : OUT }));
  const second = Array.from({ length: S.second - 1 }, (_, i) => ({ x0: P.x0, x1: P.x1, y0: UNDER, y1: LANDING_Y - (i + 1) * S.rise, z0: LANDING_Z + i * S.run, z1: LANDING_Z + (i + 1) * S.run }));
  return [...first, ...second];
}

/** Falak, padló és lépcső: aminek neki lehet menni, a tárón kívül. */
export function cellarSolids(): Box[] {
  const roof = hut.high + 0.2, door = { y0: FLOOR_Y + H.height, y1: SLAB };
  return [
    ...steps(),
    { x0: SHAFT.x0, x1: P.x1, y0: UNDER, y1: LANDING_Y, z0: L.z0, z1: LANDING_Z },
    thick({ x0: P.x0, x1: P.x1, z0: FOOT_Z, z1: R.z0 }, UNDER, FLOOR_Y), thick({ x0: R.x0, x1: R.x1, z0: R.z0, z1: R.z1 }, UNDER, FLOOR_Y),
    // A lépcsőakna, a pihenő és a folyosó falai.
    thick({ x0: hut.x0, x1: SHAFT.x0, z0: L.z0, z1: OUT }, UNDER, roof), thick({ x0: SHAFT.x1, x1: P.x0, z0: LANDING_Z, z1: OUT }, UNDER, roof), thick({ x0: SHAFT.x1, x1: P.x0, z0: OUT, z1: R.z0 }),
    thick({ x0: hut.x0, x1: P.x1 + W, z0: L.z0 - W, z1: L.z0 }), thick({ x0: P.x1, x1: P.x1 + W, z0: L.z0, z1: R.z0 }),
    thick({ x0: hut.x0, x1: hut.x1, z0: hut.z0, z1: SHAFT.z0 }, SLAB, roof),
    // A pince falai; délen a kibontott nyílás.
    thick({ x0: R.x0 - W, x1: R.x0, z0: R.z0 - W, z1: R.z1 + W }), thick({ x0: R.x1, x1: R.x1 + W, z0: R.z0 - W, z1: R.z1 + W }),
    thick({ x0: R.x0, x1: P.x0, z0: R.z0 - W, z1: R.z0 }), thick({ x0: P.x1, x1: R.x1, z0: R.z0 - W, z1: R.z0 }),
    thick({ x0: R.x0, x1: H.x0, z0: R.z1, z1: R.z1 + W }), thick({ x0: H.x1, x1: R.x1, z0: R.z1, z1: R.z1 + W }),
    { x0: H.x0, x1: H.x1, ...door, z0: R.z1, z1: R.z1 + W }, { x0: H.x0, x1: H.x1, y0: UNDER, y1: FLOOR_Y + H.sill, z0: R.z1, z1: R.z1 + W },
    // A fülke padja.
    { x0: NICHE.back - 0.1, x1: NICHE.back + T.niche.bench.depth, y0: NICHE.floor - 0.2, y1: NICHE.floor + T.niche.bench.height, z0: NICHE.z0 - 0.1, z1: NICHE.z1 + 0.1 },
    { x0: C.crock.x - C.crock.radius, x1: C.crock.x + C.crock.radius, y0: FLOOR_Y, y1: FLOOR_Y + C.crock.height, z0: C.crock.z - C.crock.radius, z1: C.crock.z + C.crock.radius },
  ];
}

/** Elforgatva álló bútor. */
function standing({ x, z, yaw, size: [w, h, d] }: { x: number; z: number; yaw: number; size: readonly [number, number, number] }): BufferGeometry {
  return new BoxGeometry(w, h, d).translate(0, h / 2, 0).applyMatrix4(new Matrix4().makeRotationY(MathUtils.degToRad(yaw)).setPosition(x, FLOOR_Y, z));
}

/** A táró padlója és két oldala; a végén a rács zárja. */
function tunnelSolid(): BufferGeometry {
  const position: number[] = [], index: number[] = [], n = Math.ceil(T.length / (2 * T.step)), side = T.half + 0.1;
  const quad = (a: number[], b: number[], c: number[], d: number[]) => { const i = position.length / 3; position.push(...a, ...b, ...c, ...d); index.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const at = (s: number, off: number, y: number) => { const p = tunnelAt(s, off); return [p.x, y, p.z]; };
  for (let i = 0; i < n; i++) {
    const s0 = W + ((T.length - W) * i) / n, s1 = W + ((T.length - W) * (i + 1)) / n, y0 = tunnelFloor(s0), y1 = tunnelFloor(s1), up = PLAYER.capsuleHeight + 0.4;
    quad(at(s0, -side, y0), at(s0, side, y0), at(s1, side, y1), at(s1, -side, y1));
    quad(at(s0, T.clear, y0 - 0.2), at(s1, T.clear, y1 - 0.2), at(s1, T.clear, y1 + up), at(s0, T.clear, y0 + up));
  }
  // A nyugati fal a pihenőfülkénél megszakad: ott a fülke két oldala és hátfala zár.
  const { from, to, back } = NICHE, deep = back - T.x, inset = 0.05, low = tunnelFloor(to) - 0.2, high = tunnelFloor(from) + PLAYER.capsuleHeight + 0.4;
  const west = (s0: number, s1: number) => { const k = Math.ceil((s1 - s0) / (2 * T.step)); for (let i = 0; i < k; i++) { const a = s0 + ((s1 - s0) * i) / k, b = s0 + ((s1 - s0) * (i + 1)) / k; quad(at(a, -T.clear, tunnelFloor(a) - 0.2), at(b, -T.clear, tunnelFloor(b) - 0.2), at(b, -T.clear, tunnelFloor(b) + high - tunnelFloor(from)), at(a, -T.clear, tunnelFloor(a) + high - tunnelFloor(from))); } };
  west(W, from + inset); west(to - inset, T.length);
  for (const s of [from + inset, to - inset]) quad(at(s, -T.clear, low), at(s, deep, low), at(s, deep, high), at(s, -T.clear, high));
  quad(at(from, deep, low), at(to, deep, low), at(to, deep, high), at(from, deep, high));
  quad(at(from, deep, tunnelFloor(from)), at(from, -side, tunnelFloor(from)), at(to, -side, tunnelFloor(to)), at(to, deep, tunnelFloor(to)));
  const y = tunnelFloor(T.length), end = T.length - 0.05;
  quad(at(end, -side, y - 0.2), at(end, side, y - 0.2), at(end, side, y + T.height), at(end, -side, y + T.height));
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A ház és az udvar ütközőhálója a pincével és a táróval kiegészítve. */
export function cellarCollision(house: BufferGeometry): BufferGeometry {
  const parts = [house, boxesGeometry(cellarSolids()), standing(C.shelf), standing(C.potatoes), standing(C.coal), standing(C.stool), tunnelSolid()], merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

/** Ami a föld alatt megnézhető. A csövet utána meg is lehet hallgatni. */
export const BELOW_THINGS = ['pipe', 'stool', 'twoPrints', 'carbideTin', 'crumbs', 'dents', 'sign'] as const;
export type BelowThing = (typeof BELOW_THINGS)[number];
export const isBelowThing = (t: string): t is BelowThing => (BELOW_THINGS as readonly string[]).includes(t);

/** A pince és a táró célfelületei. */
export function cellarTargets(): { thing: BelowThing; box: Box }[] {
  const { niche: { bench, tin, cloth, lime }, dents } = T, { stool, chalk } = C, top = NICHE.floor + bench.height, shelf = NICHE.back + bench.depth / 2, dent = tunnelFloor(T.niche.s) + C.pipe.height, first = tunnelAt(dents[0][0], C.pipe.off), last = tunnelAt(dents.at(-1)![0], C.pipe.off);
  const { pipe } = C, { sign, prints: { look, high } } = T, at = tunnelAt(sign.s, sign.off), y = tunnelFloor(sign.s) + sign.y, [w, h] = sign.size, reach = 0.09;
  const c = Math.abs(Math.cos(at.yaw)) * w * 0.5 + 0.03, s = Math.abs(Math.sin(at.yaw)) * w * 0.5 + 0.03;
  return [
    { thing: 'pipe', box: { x0: pipe.x - reach, x1: pipe.x + reach, y0: pipe.y - 0.16, y1: pipe.y + 0.2, z0: pipe.z - pipe.reach - 0.1, z1: pipe.z } },
    { thing: 'twoPrints', box: { x0: T.x - T.clear, x1: T.x + T.clear, y0: tunnelFloor(look[1]), y1: tunnelFloor(look[0]) + high, z0: R.z1 + look[0], z1: R.z1 + look[1] } },
    { thing: 'stool', box: { x0: stool.x - 0.2, x1: stool.x + 0.2, y0: FLOOR_Y, y1: FLOOR_Y + stool.size[1] + 0.08, z0: stool.z - 0.2, z1: stool.z + 0.2 } },
    { thing: 'stool', box: { x0: R.x1 - 0.02, x1: R.x1, y0: FLOOR_Y + chalk.y - chalk.size[1] / 2, y1: FLOOR_Y + chalk.y + chalk.size[1] / 2, z0: chalk.z - chalk.size[0] / 2, z1: chalk.z + chalk.size[0] / 2 } },
    { thing: 'carbideTin', box: { x0: shelf - tin.radius, x1: shelf + tin.radius, y0: top, y1: top + tin.height, z0: NICHE.z + tin.at - tin.radius, z1: NICHE.z + tin.at + tin.radius } },
    { thing: 'carbideTin', box: { x0: NICHE.back + bench.depth + lime.out - 0.15, x1: NICHE.back + bench.depth + lime.out + 0.15, y0: NICHE.floor, y1: NICHE.floor + 0.06, z0: NICHE.z + lime.at - 0.17, z1: NICHE.z + lime.at + 0.17 } },
    { thing: 'crumbs', box: { x0: shelf - cloth.size / 2, x1: shelf + cloth.size / 2, y0: top, y1: top + 0.05, z0: NICHE.z + cloth.at - cloth.size / 2, z1: NICHE.z + cloth.at + cloth.size / 2 } },
    { thing: 'dents', box: { x0: first.x - C.pipe.radius - 0.02, x1: first.x + C.pipe.radius, y0: dent - 0.07, y1: dent + 0.07, z0: first.z, z1: last.z } },
    { thing: 'sign', box: { x0: at.x - c, x1: at.x + c, y0: y - h / 2, y1: y + h / 2, z0: at.z - s, z1: at.z + s } },
  ];
}

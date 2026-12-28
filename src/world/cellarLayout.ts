import { BoxGeometry, BufferGeometry, Float32BufferAttribute, MathUtils, Matrix4 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELLAR as C, HOUSE, PLAYER, TUNNEL as T } from '../config';
import { boxesGeometry } from './boxes';
import { FLOOR_Y, FOOT_Z, LANDING_Y, LANDING_Z, SHAFT, tunnelAt, tunnelFloor } from './cellarPlan';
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
    for (const off of [-T.clear, T.clear]) quad(at(s0, off, y0 - 0.2), at(s1, off, y1 - 0.2), at(s1, off, y1 + up), at(s0, off, y0 + up));
  }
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
  const parts = [house, boxesGeometry(cellarSolids()), standing(C.shelf), standing(C.potatoes), standing(C.coal), tunnelSolid()], merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

/** A pince és a táró célfelületei. */
export function cellarTargets(): { thing: 'pipe' | 'twoPrints' | 'sign'; box: Box }[] {
  const { pipe } = C, { sign, prints: { look, high } } = T, at = tunnelAt(sign.s, sign.off), y = tunnelFloor(sign.s) + sign.y, [w, h] = sign.size, reach = 0.09;
  const c = Math.abs(Math.cos(at.yaw)) * w * 0.5 + 0.03, s = Math.abs(Math.sin(at.yaw)) * w * 0.5 + 0.03;
  return [
    { thing: 'pipe', box: { x0: pipe.x - reach, x1: pipe.x + reach, y0: pipe.y - 0.16, y1: pipe.y + 0.2, z0: pipe.z - pipe.reach - 0.1, z1: pipe.z } },
    { thing: 'twoPrints', box: { x0: T.x - T.clear, x1: T.x + T.clear, y0: tunnelFloor(look[1]), y1: tunnelFloor(look[0]) + high, z0: R.z1 + look[0], z1: R.z1 + look[1] } },
    { thing: 'sign', box: { x0: at.x - c, x1: at.x + c, y0: y - h / 2, y1: y + h / 2, z0: at.z - s, z1: at.z + s } },
  ];
}

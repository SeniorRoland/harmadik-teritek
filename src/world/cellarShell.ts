import { BufferGeometry, Float32BufferAttribute, Path, Shape, ShapeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELLAR as C, HOUSE, LIGHTMAP } from '../config';
import { FLOOR_Y, FOOT_Z, hutRoof, LANDING_Y, LANDING_Z, passageCeiling, SHAFT, vaultAt } from './cellarPlan';
import { cellarDoorway } from './layout';
import { packCharts } from './lightmapUv';
import { seeded } from './random';

type P2 = readonly [number, number];
type P3 = readonly [number, number, number];
export type CellarSurface = 'brick' | 'earth' | 'planks';
/** Egy lap: a geometriája, és a kiterített mérete. Az `uv` méterben mér, ebből lesz a helye a fénytérképen is. */
interface Patch { name: CellarSurface; geometry: BufferGeometry; x: number; y: number; w: number; h: number }

const { stairs: S, landing: L, passage: P, room: R, hole: H, wall: W } = C, OUT = -HOUSE.outerWall / 2;
/** A magasságok a pince padlójától: így a téglasorok mindenhol egész sorral indulnak. */
const up = (y: number): number => y - FLOOR_Y;
const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3(), to = new Vector3();

function patch(name: CellarSurface, uv: readonly P2[], position: number[], index: number[], toward: P3, smooth: boolean): Patch {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv.flatMap(([u, v]) => [u, v]), 2));
  // Mindegyik háromszög a megadott pont felé néz.
  for (let i = 0; i < index.length; i += 3) {
    const [p, q, r] = [index[i]!, index[i + 1]!, index[i + 2]!];
    a.fromArray(position, p * 3); b.fromArray(position, q * 3); c.fromArray(position, r * 3);
    n.subVectors(b, a).cross(c.sub(a));
    if (n.dot(to.set(...toward).sub(a)) < 0) { index[i + 1] = r; index[i + 2] = q; }
  }
  g.setIndex(index);
  const own = smooth ? g : g.toNonIndexed();
  own.computeVertexNormals();
  if (!smooth) { g.dispose(); own.setIndex(Array.from({ length: own.getAttribute('position').count }, (_, i) => i)); }
  const us = uv.map((p) => p[0]), vs = uv.map((p) => p[1]), x = Math.min(...us), y = Math.min(...vs);
  return { name, geometry: own, x, y, w: Math.max(...us) - x, h: Math.max(...vs) - y };
}

/** Sík lap a körvonalából; a `map` teszi a helyére. */
function flat(name: CellarSurface, outline: readonly P2[], map: (u: number, v: number) => P3, toward: P3, hole?: readonly P2[]): Patch {
  const path = <T extends Path>(p: T, points: readonly P2[]): T => { points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
  const shape = path(new Shape(), outline);
  if (hole) shape.holes.push(path(new Path(), hole));
  const g = new ShapeGeometry(shape), p = g.getAttribute('position'), uv = Array.from({ length: p.count }, (_, i): P2 => [p.getX(i), p.getY(i)]);
  const made = patch(name, uv, uv.flatMap(([u, v]) => map(u, v)), Array.from(g.index!.array), toward, false);
  g.dispose();
  return made;
}
const rect = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Törött vonal mentén végighúzott szalag: lépcső, boltozat, a kibontott nyílás széle. */
function ribbon(name: CellarSurface, line: readonly P3[], across: P3, toward: P3, smooth = false, along = 0): Patch {
  const wide = Math.hypot(...across), position: number[] = [], uv: P2[] = [], index: number[] = [];
  let v = along;
  line.forEach((p, i) => {
    if (i) v += Math.hypot(p[0] - line[i - 1]![0], p[1] - line[i - 1]![1], p[2] - line[i - 1]![2]);
    position.push(...p, p[0] + across[0], p[1] + across[1], p[2] + across[2]);
    uv.push([0, v], [wide, v]);
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i);
  });
  return patch(name, uv, position, index, toward, smooth);
}

/** A kibontott nyílás körvonala a falban, a pince padlójától mérve: soronként fél téglával ugrál, a teteje beszűkül. */
export function brokenEdge(): P2[] {
  const rnd = seeded(57), rows = Math.floor((H.height - H.sill) / H.course), left: P2[] = [], right: P2[] = [];
  for (let i = 0; i < rows; i++) {
    const y0 = H.sill + i * H.course, y1 = y0 + H.course, t = Math.max(0, (y1 - 1.45) / (H.height - 1.45)), narrow = 0.4 * t * t;
    const cut = () => (i % 2 ? 0.03 : 0.125) * (rnd() < 0.8 ? 1 : 0.4) + rnd() * 0.012, l = H.x0 - cut() + narrow, r = H.x1 + cut() - narrow;
    left.push([l, y0], [l, y1]);
    right.push([r, y0], [r, y1]);
  }
  return [...left, ...right.reverse()];
}

function patches(): Patch[] {
  const { x0, x1, z0 } = SHAFT, mid = (R.x0 + R.x1) / 2, inRoom: P3 = [mid, FLOOR_Y + 1, (R.z0 + R.z1) / 2], out: Patch[] = [];
  const wallX = (x: number) => (z: number, y: number): P3 => [x, y + FLOOR_Y, z], wallZ = (z: number) => (x: number, y: number): P3 => [x, y + FLOOR_Y, z], lying = (y: number) => (x: number, z: number): P3 => [x, y, z];
  const low = up(L.ceiling), base = up(LANDING_Y), inStairs: P3 = [(x0 + x1) / 2, LANDING_Y + 1, -2], inPassage: P3 = [(P.x0 + P.x1) / 2, FLOOR_Y + 1, -1];
  // A lejáró és az első kar.
  out.push(
    flat('brick', [[OUT, base], [OUT, up(hutRoof(OUT))], [z0, up(hutRoof(z0))], [z0, low], [L.z0, low], [L.z0, base]], wallX(x0), inStairs),
    flat('brick', [[OUT, base], [OUT, up(hutRoof(OUT))], [z0, up(hutRoof(z0))], [z0, low], [LANDING_Z, low], [LANDING_Z, base]], wallX(x1), inStairs),
    flat('brick', rect(x0, low, x1, up(hutRoof(z0))), wallZ(z0), [4, 0, 0]),
    ribbon('planks', [[x0, hutRoof(OUT), OUT], [x0, hutRoof(z0), z0]], [x1 - x0, 0, 0], [4, -5, -2]),
  );
  const flight: P3[] = [[x0, 0, OUT]];
  for (let i = 0; i < S.first; i++) flight.push([x0, -i * S.rise, S.from - i * S.run], [x0, -(i + 1) * S.rise, S.from - i * S.run]);
  out.push(ribbon('brick', flight, [x1 - x0, 0, 0], [4, 6, -20]));
  // A pihenő és a második kar.
  out.push(
    flat('brick', rect(x0, L.z0, P.x1, LANDING_Z), lying(LANDING_Y), [4, 5, -4]),
    flat('brick', [[x0, L.z0], [P.x1, L.z0], [P.x1, LANDING_Z], [x1, LANDING_Z], [x1, z0], [x0, z0]], lying(L.ceiling), [4, -9, -4]),
    flat('brick', rect(x0, base, P.x1, low), wallZ(L.z0), [4, -1, 0]),
    flat('brick', rect(x1, base - S.rise, P.x0, low), wallZ(LANDING_Z), [4.6, -1.5, -9]),
  );
  const second: P3[] = [];
  for (let i = 0; i < S.second; i++) second.push([P.x0, LANDING_Y - i * S.rise, LANDING_Z + i * S.run], [P.x0, LANDING_Y - (i + 1) * S.rise, LANDING_Z + i * S.run]);
  out.push(ribbon('brick', second, [P.x1 - P.x0, 0, 0], [5, 6, 20]));
  const above = (z: number): P2 => [z, up(passageCeiling(z))];
  out.push(
    flat('brick', [[L.z0, 0], [R.z0, 0], above(R.z0), above(P.bend), above(LANDING_Z), [L.z0, low]], wallX(P.x1), inPassage),
    flat('brick', [[LANDING_Z, 0], [R.z0, 0], above(R.z0), above(P.bend), above(LANDING_Z)], wallX(P.x0), inPassage),
    ribbon('brick', [LANDING_Z, P.bend, R.z0].map((z): P3 => [P.x0, passageCeiling(z), z]), [P.x1 - P.x0, 0, 0], [5, -9, -1]),
    flat('brick', rect(P.x0, FOOT_Z, P.x1, R.z0), lying(FLOOR_Y), inPassage),
  );
  // A pince.
  const arch = Array.from({ length: 25 }, (_, i): P2 => { const x = R.x0 + ((R.x1 - R.x0) * i) / 24; return [x, vaultAt(x)]; }), end: P2[] = [[R.x0, 0], ...arch, [R.x1, 0]], edge = brokenEdge();
  out.push(
    flat('earth', rect(R.x0, R.z0, R.x1, R.z1), lying(FLOOR_Y), inRoom),
    flat('brick', rect(R.z0, 0, R.z1, R.spring), wallX(R.x0), inRoom), flat('brick', rect(R.z0, 0, R.z1, R.spring), wallX(R.x1), inRoom),
    // A folyosó nyílása a fal aljáig ér: a körvonal része, nem lyuk.
    flat('brick', [[R.x0, 0], ...arch, [R.x1, 0], [P.x1, 0], [P.x1, P.height], [P.x0, P.height], [P.x0, 0]], wallZ(R.z0), inRoom),
    flat('brick', end, wallZ(R.z1), inRoom, edge),
    ribbon('brick', arch.map(([x, y]): P3 => [x, y + FLOOR_Y, R.z0]), [0, 0, R.z1 - R.z0], inRoom, true),
    // A kibontott fal vastagsága, és a táró felőli oldala.
    ribbon('brick', [...edge, edge[0]!].map(([x, y]): P3 => [x, y + FLOOR_Y, R.z1]), [0, 0, W], [(H.x0 + H.x1) / 2, FLOOR_Y + 0.9, R.z1 + W / 2]),
    flat('brick', rect(H.x0 - 0.7, -0.1, H.x1 + 0.7, 2.6), wallZ(R.z1 + W), [3, FLOOR_Y, 20], edge),
  );
  // Az ajtónyílás fölső lapja a vastag falban.
  const door = cellarDoorway();
  out.push(flat('brick', rect(door.x0, door.z0, door.x1, door.z1), lying(door.y1), [4, -9, 0]));
  return out;
}

/** A lejáró, a lépcső és a pince felületei anyagonként: méterben mért textúra (`uv`) és közös fénytérkép (`uv1`). */
export function cellarShell(): { name: CellarSurface; geometry: BufferGeometry }[] {
  const list = patches(), { scale, charts } = packCharts(list.map((p) => [p.w, p.h] as const), C.lightmap, LIGHTMAP.padding);
  list.forEach(({ geometry: g, x, y }, k) => {
    const uv = g.getAttribute('uv'), uv1: number[] = [], chart = charts[k]!;
    for (let i = 0; i < uv.count; i++) uv1.push((chart.x + (uv.getX(i) - x) * scale) / C.lightmap, (chart.y + (uv.getY(i) - y) * scale) / C.lightmap);
    g.setAttribute('uv1', new Float32BufferAttribute(uv1, 2));
  });
  return (['brick', 'earth', 'planks'] as const).map((name) => {
    const parts = list.filter((p) => p.name === name).map((p) => p.geometry), geometry = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    return { name, geometry };
  });
}

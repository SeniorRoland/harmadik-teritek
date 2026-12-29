import { BufferGeometry, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GROUND, MINE as M } from '../../config';
import { packCharts } from '../lightmapUv';
import { minePanels, mineRoad, mineSnow, type Panel, panelTiles, type ShellKind } from './plan';

type Range = readonly [number, number];
type P3 = [number, number, number];
/** Egy sík lap: téglalapok az `u`, `v` síkban, méterben. */
interface Face { kind: ShellKind; axis: Panel['axis']; at: number; up: 1 | -1; u: Range; v: Range; tiles: { u: Range; v: Range }[] }

const place = (axis: Panel['axis'], at: number, u: number, v: number): P3 => (axis === 'x' ? [at, v, u] : axis === 'y' ? [u, at, v] : [u, v, at]);

function facesOf(p: Panel): Face[] {
  const out: Face[] = [], tiles = panelTiles(p);
  if (p.low) out.push({ kind: p.low, axis: p.axis, at: p.at[0], up: -1, u: p.u, v: p.v, tiles });
  if (p.high) out.push({ kind: p.high, axis: p.axis, at: p.at[1], up: 1, u: p.u, v: p.v, tiles });
  // A nyílások bélése, és ha kell, a födém széle: az `u`, illetve a `v` tengelyre merőleges keskeny lapok.
  const across = (axis: Panel['axis'], at: number, up: 1 | -1, a: Range, b: Range): Face => ({ kind: p.edge, axis, at, up, u: a, v: b, tiles: [{ u: a, v: b }] });
  const frame = (u: Range, v: Range, out_: 1 | -1) => {
    const flip = (s: 1 | -1) => (s * out_) as 1 | -1;
    if (p.axis === 'x') return [across('z', u[0], flip(-1), p.at, v), across('z', u[1], flip(1), p.at, v), across('y', v[0], flip(-1), p.at, u), across('y', v[1], flip(1), p.at, u)];
    if (p.axis === 'z') return [across('x', u[0], flip(-1), p.at, v), across('x', u[1], flip(1), p.at, v), across('y', v[0], flip(-1), u, p.at), across('y', v[1], flip(1), u, p.at)];
    return [across('x', u[0], flip(-1), v, p.at), across('x', u[1], flip(1), v, p.at), across('z', v[0], flip(-1), u, p.at), across('z', v[1], flip(1), u, p.at)];
  };
  for (const h of p.holes ?? []) out.push(...frame(h.u, h.v, -1));
  if (p.rim) out.push(...frame(p.u, p.v, 1));
  return out;
}

/** A téglalapok sarkai úgy, hogy a lap a megadott irányba nézzen. */
function build({ axis, at, up, tiles }: Face): { position: number[]; normal: number[]; uv: number[]; index: number[] } {
  const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  const n: P3 = axis === 'x' ? [up, 0, 0] : axis === 'y' ? [0, up, 0] : [0, 0, up];
  // Az X és az Y tengelynél az (u, v) sorrend tükrözött.
  const straight = (axis === 'z') === (up === 1);
  for (const { u, v } of tiles) {
    const k = position.length / 3;
    for (const [a, b] of [[u[0], v[0]], [u[1], v[0]], [u[1], v[1]], [u[0], v[1]]] as const) { position.push(...place(axis, at, a, b)); normal.push(...n); uv.push(a, axis === 'y' ? -b : b); }
    index.push(...(straight ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
  }
  return { position, normal, uv, index };
}

const geometry = (position: number[], normal: number[] | undefined, uv: number[], uv1: number[], index: number[]): BufferGeometry => {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  if (normal) g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('uv1', new Float32BufferAttribute(uv1, 2));
  g.setIndex(index);
  if (!normal) g.computeVertexNormals();
  return g;
};

const range = (from: number, to: number, step: number): number[] => { const n = Math.round((to - from) / step); return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n); };
/** Rács a hó magasságával. A `worn`: a hókotró két nyoma. */
function snowGrid(xs: readonly number[], zs: (x: number) => readonly number[]): { position: number[]; uv: number[]; worn: number[]; index: number[] } {
  const position: number[] = [], uv: number[] = [], worn: number[] = [], index: number[] = [], { ruts, half } = M.road, bell = (d: number) => Math.exp(-((d / 0.2) ** 2));
  xs.forEach((x, i) => {
    const row = zs(x), center = mineRoad(x);
    row.forEach((z, j) => {
      position.push(x, GROUND.level + mineSnow(x, z), z);
      uv.push(x, -z);
      const off = z - center, on = x < M.gate.x + 12 ? 1 - Math.max(0, (x - M.gate.x - 4) / 8) : 0;
      worn.push(Math.abs(off) < half ? Math.min(1, on) * (bell(off - ruts) + bell(off + ruts)) : 0);
      if (i < xs.length - 1 && j < row.length - 1) { const a = i * row.length + j, b = a + row.length; index.push(a, a + 1, b, a + 1, b + 1, b); }
    });
  });
  return { position, uv, worn, index };
}

/** Az udvar és a környéke azon része, amelyet a fénytérkép világít meg. */
export const yardArea = () => { const { x1, z0, z1, margin: m } = M.yard; return { x0: M.road.x1, x1: x1 + m, z0: z0 - m, z1: z1 + m }; };

/** Az épületek felületei anyagonként és az udvar hava, közös fénytérképpel (`uv1`). */
export function mineShell(): { shell: { kind: ShellKind; geometry: BufferGeometry }[]; ground: BufferGeometry } {
  const { size, ground: share, padding } = M.lightmap, area = yardArea(), faces = minePanels().flatMap(facesOf);
  const sizes: [number, number][] = [...faces.map((f): [number, number] => [f.u[1] - f.u[0], f.v[1] - f.v[0]]), [(area.x1 - area.x0) * share, (area.z1 - area.z0) * share]];
  // A magas, keskeny lapok fektetve jobban elférnek: a fénytérképen mindegyik hosszabb oldala vízszintes.
  const lying = sizes.map(([w, h]) => h > w), { scale, charts } = packCharts(sizes.map(([w, h], i) => (lying[i] ? [h, w] : [w, h]) as [number, number]), size, padding);
  const at = (i: number, x: number, y: number): [number, number] => { const c = charts[i]!, [p, q] = lying[i] ? [y, x] : [x, y]; return [(c.x + p * scale) / size, (c.y + q * scale) / size]; };
  const parts = new Map<ShellKind, BufferGeometry[]>();
  faces.forEach((f, i) => {
    const { position, normal, uv, index } = build(f), uv1: number[] = [];
    for (const t of f.tiles) for (const [a, b] of [[t.u[0], t.v[0]], [t.u[1], t.v[0]], [t.u[1], t.v[1]], [t.u[0], t.v[1]]] as const) uv1.push(...at(i, a - f.u[0], b - f.v[0]));
    const list = parts.get(f.kind) ?? [];
    list.push(geometry(position, normal, uv, uv1, index));
    parts.set(f.kind, list);
  });
  const zs = range(area.z0, area.z1, M.yard.step), snow = snowGrid(range(area.x0, area.x1, M.yard.step), () => zs), uv1: number[] = [];
  for (let k = 0; k < snow.position.length; k += 3) uv1.push(...at(faces.length, (snow.position[k]! - area.x0) * share, (snow.position[k + 2]! - area.z0) * share));
  const ground = geometry(snow.position, undefined, snow.uv, uv1, snow.index);
  ground.setAttribute('worn', new Float32BufferAttribute(snow.worn, 1));
  return {
    shell: [...parts].map(([kind, list]) => { const g = mergeGeometries(list); for (const p of list) p.dispose(); return { kind, geometry: g }; }),
    ground,
  };
}

/** Az erdei út hava 24,5 méteres darabokban, hogy ami a kamera mögött van, ne rajzolódjon ki. */
export function roadSnow(from: number, to: number): BufferGeometry {
  const side = [...range(0, 5.2, 0.2), ...range(6, 30, 1)], line = [...side.slice(1).reverse().map((v) => -v), ...side], area = yardArea();
  // Az udvar felé eső szélén a sorok az udvar rácsának a szélét követik.
  const snow = snowGrid(range(from, to, M.road.step), (x) => line.map((v) => { const c = mineRoad(x) + v; return Math.max(area.z0, Math.min(area.z1, c)); }));
  const g = geometry(snow.position, undefined, snow.uv, snow.uv, snow.index);
  g.deleteAttribute('uv1');
  g.setAttribute('worn', new Float32BufferAttribute(snow.worn, 1));
  return g;
}

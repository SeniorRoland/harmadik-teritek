import { type BufferGeometry, Float32BufferAttribute, Matrix4, Path, Shape, ShapeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ATTIC as A, HOUSE, LIGHTMAP } from '../config';
import { roofAt } from './atticLayout';
import { packCharts } from './lightmapUv';

type P2 = readonly [number, number];
/** Sík lap: a körvonala és a lyuka a saját síkjában, és hogy hová kerül. */
interface Panel { name: 'floor' | 'roof' | 'gable'; outline: readonly P2[]; hole?: readonly P2[]; place: Matrix4; turned?: true }

const { width: W, depth: D } = HOUSE, MID = D / 2;
const rect = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const basis = (x: [number, number, number], y: [number, number, number], at: [number, number, number]) => {
  const u = new Vector3(...x), v = new Vector3(...y);
  return new Matrix4().makeBasis(u, v, u.clone().cross(v)).setPosition(...at);
};

function panels(): Panel[] {
  const { hatch: h, window: w } = A, eaves = MID + A.half, length = Math.hypot(A.half, A.ridge), c = A.half / length, s = A.ridge / length;
  const gable: P2[] = [[-A.half, 0], [A.half, 0], [0, A.ridge]];
  return [
    { name: 'floor', outline: rect(0, -eaves, W, A.half - MID), hole: rect(h.x0, -h.z1, h.x1, -h.z0), place: basis([1, 0, 0], [0, 0, -1], [0, 0, 0]) },
    // A deszkázat a gerinctől az ereszig, lefelé nézve. Az első az északi, a második a déli oldal.
    { name: 'roof', outline: rect(0, 0, W, length), place: basis([1, 0, 0], [0, s, c], [0, 0, MID - A.half]) },
    { name: 'roof', outline: rect(-W, 0, 0, length), place: basis([-1, 0, 0], [0, s, -c], [0, 0, MID + A.half]) },
    { name: 'gable', outline: gable, place: basis([0, 0, -1], [0, 1, 0], [0, 0, MID]), turned: true },
    { name: 'gable', outline: gable, hole: rect(w.z - MID - w.width / 2, w.y - w.height / 2, w.z - MID + w.width / 2, w.y + w.height / 2), place: basis([0, 0, 1], [0, 1, 0], [W, 0, MID]) , turned: true },
  ];
}

/** A padlás padlója, deszkázata és két oromfala: méterben mért textúra (`uv`) és közös fénytérkép (`uv1`). A ház alaprajza szerint. */
export function atticShell(): { name: Panel['name']; geometry: BufferGeometry }[] {
  const list = panels(), bounds = list.map(({ outline }) => ({ x: Math.min(...outline.map((p) => p[0])), y: Math.min(...outline.map((p) => p[1])), x1: Math.max(...outline.map((p) => p[0])), y1: Math.max(...outline.map((p) => p[1])) }));
  const { scale, charts } = packCharts(bounds.map((b) => [b.x1 - b.x, b.y1 - b.y] as const), A.lightmap, LIGHTMAP.padding);
  const built = list.map(({ name, outline, hole, place, turned }, n) => {
    const shape = new Shape();
    outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    if (hole) {
      const cut = new Path();
      [...hole].reverse().forEach(([x, y], i) => (i ? cut.lineTo(x, y) : cut.moveTo(x, y)));
      cut.closePath();
      shape.holes.push(cut);
    }
    const g = new ShapeGeometry(shape), p = g.getAttribute('position'), uv: number[] = [], uv1: number[] = [], b = bounds[n]!, chart = charts[n]!;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      // Az oromfal deszkái állnak, a tetőé és a padlóé a ház hosszában futnak.
      uv.push(...(turned ? [y, x] : [x, y]));
      uv1.push((chart.x + (x - b.x) * scale) / A.lightmap, (chart.y + (y - b.y) * scale) / A.lightmap);
    }
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setAttribute('uv1', new Float32BufferAttribute(uv1, 2));
    return { name, geometry: g.applyMatrix4(place) };
  });
  return (['floor', 'roof', 'gable'] as const).map((name) => {
    const parts = built.filter((b) => b.name === name).map((b) => b.geometry), geometry = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    return { name, geometry };
  });
}

/** Szarufák, torokgerendák, szelemenek és oszlopok hossza és helye, a ház alaprajza szerint. */
export function atticFrame(): { from: [number, number, number]; to: [number, number, number]; width: number; depth: number }[] {
  const { rafter: r, collar, purlin: p, posts } = A, out: ReturnType<typeof atticFrame> = [], n = Math.floor(W / r.every), first = (W - (n - 1) * r.every) / 2;
  const below = r.depth / 2, tilt = Math.hypot(1, A.ridge / A.half);
  for (let i = 0; i < n; i++) {
    const x = first + i * r.every;
    for (const e of [-1, 1]) out.push({ from: [x, roofAt(MID + e * A.half) - below * tilt, MID + e * A.half], to: [x, A.ridge - below * tilt, MID], width: r.width, depth: r.depth });
    if (i % 2) { const reach = (1 - (collar.y + collar.height) / A.ridge) * A.half + 0.12; out.push({ from: [x + r.width * 0.9, collar.y + collar.height / 2, MID - reach], to: [x + r.width * 0.9, collar.y + collar.height / 2, MID + reach], width: r.width * 0.8, depth: collar.height }); }
  }
  for (const e of [-1, 1]) {
    const z = MID + e * p.off, y = roofAt(z) - r.depth * tilt - p.size / 2;
    out.push({ from: [0, y, z], to: [W, y, z], width: p.size, depth: p.size });
    for (const x of posts) {
      out.push({ from: [x, 0, z], to: [x, y - p.size / 2, z], width: p.size, depth: p.size });
      for (const s of [-1, 1]) out.push({ from: [x, y - 0.5, z], to: [x + s * 0.45, y - p.size / 2, z], width: p.size * 0.6, depth: p.size * 0.6 });
    }
  }
  return out;
}

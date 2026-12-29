import { BufferGeometry, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELLAR, TUNNEL as T } from '../config';
import { NICHE, tunnelAt, tunnelFloor } from './cellarPlan';

const FROM = CELLAR.wall;
/** Sima, ismételhető zaj −1…1 között. */
const wave = (s: number, a: number): number => 0.34 * Math.sin(s * 2.3 + a * 5.1) + 0.27 * Math.sin(s * 4.9 - a * 8.7 + 1.3) + 0.22 * Math.sin(s * 9.7 + a * 13.1 + 0.6) + 0.17 * Math.sin(s * 17.3 - a * 21.7);
/** A járatfenék egyenetlensége; a nyomok és a sínek ehhez képest feküsznek. */
const uneven = (s: number, off: number): number => 0.006 * (wave(s * 0.7, off) + Math.max(0, Math.abs(off) - 0.62) * 9);

/** Háló a táró hosszában: `row` ad egy keresztmetszetet, `[oldalra, magasság, kiterített hossz]` pontokkal. */
function sweep(from: number, to: number, step: number, row: (s: number) => readonly (readonly [number, number, number])[]): BufferGeometry {
  const position: number[] = [], uv: number[] = [], index: number[] = [], n = Math.ceil((to - from) / step);
  let across = 0;
  for (let i = 0; i <= n; i++) {
    const s = from + ((to - from) * i) / n, points = row(s), base = tunnelFloor(s);
    across = points.length;
    for (const [off, y, v] of points) { const p = tunnelAt(s, off); position.push(p.x, base + y, p.z); uv.push(s, v); }
    if (i) for (let k = 0; k + 1 < across; k++) { const q = (i - 1) * across + k, r = q + across; index.push(q, r, q + 1, q + 1, r, r + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A vágott kőzet: a két oldal és a főte, befelé nézve. A vájat csak kifelé tér el a szabad szelvénytől. */
export function tunnelRock(): BufferGeometry {
  const { half, height, rough } = T, low = 5, top = 11, outline: [number, number][] = [];
  for (let i = 0; i < low; i++) outline.push([half - 0.05 * (i / low), (height * 0.62 * i) / low - (i ? 0 : 0.06)]);
  for (let i = 0; i < top; i++) { const a = (Math.PI * i) / (top - 1), r = half - 0.05; outline.push([r * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.75, height * 0.62 + height * 0.38 * Math.sin(a) ** 0.7]); }
  for (let i = low - 1; i >= 0; i--) outline.push([-outline[i]![0], outline[i]![1]]);
  const long = [0];
  outline.slice(1).forEach(([x, y], i) => long.push(long[i]! + Math.hypot(x - outline[i]![0], y - outline[i]![1])));
  const ring = (s: number) => outline.map(([x, y], i) => {
    const d = Math.hypot(x, y - height * 0.45), k = 1 + (rough * (0.55 + 0.5 * wave(s, i * 0.41))) / d;
    return [x * k, y < 0 ? y : height * 0.45 + (y - height * 0.45) * k, long[i]!] as const;
  });
  // A fülkénél a nyugati oldal a szemöldökig hiányzik; a széleit az ácsolat oszlopai takarják.
  const over = outline.findIndex(([x, y], i) => i > outline.length / 2 && x < 0 && y < T.niche.height), { from, to } = NICHE, step = T.step / 1.6;
  const parts = [
    sweep(FROM, from, step, ring), sweep(to, T.dark, step, ring),
    sweep(from, to, step, (s) => [...ring(s).slice(0, over), [LIP, T.niche.height, long[over]!] as const]),
    nicheRock(),
  ];
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return g;
}

/** A szemöldök éle a táró középvonalától. */
const LIP = -T.half * 0.86;
/** A fülke fala: a szája téglalap, befelé kerekedik, a hátfala egyenetlen. A pontok a táró hosszában, magasságban és befelé értendők. */
function nicheRock(): BufferGeometry {
  const { height, dome, depth } = T.niche, { from, to, floor } = NICHE, wide = to - from, side = 8, top = 9, rows = 9, position: number[] = [], uv: number[] = [], index: number[] = [];
  const edge: [number, number][] = [];
  for (let i = 0; i < side; i++) edge.push([0, i / side]);
  for (let i = 0; i <= top; i++) edge.push([i / top, 1]);
  for (let i = side - 1; i >= 0; i--) edge.push([1, i / side]);
  const long = [0];
  edge.slice(1).forEach(([a, b], i) => long.push(long[i]! + Math.hypot((a - edge[i]![0]) * wide, (b - edge[i]![1]) * height)));
  const across = edge.length, point = (a: number, b: number, t: number) => {
    // Befelé haladva a sarkok legömbölyödnek, a mennyezet kicsit megemelkedik.
    const round = Math.min(1, t * 3), u = (a - 0.5) * 2, corner = Math.max(0, Math.abs(u) + b - 1.55) * 0.42 * round, bump = 0.05 * round * wave(t * 1.5, a * 2 + b * 3);
    const lip = b > 0.72 ? (LIP + T.half) * ((b - 0.72) / 0.28) * (1 - round) : 0;
    position.push(T.x - T.half + 0.05 + lip - t * (depth + 0.05), floor - 0.05 + (height + 0.05) * b - corner * 0.8 + (b === 1 ? dome * round * (1 - u * u) + bump : 0), NICHE.z + ((u * wide) / 2) * (1 - corner * 0.7) + (Math.abs(u) === 1 ? u * Math.abs(bump) : 0));
  };
  for (let r = 0; r <= rows; r++) for (let i = 0; i < across; i++) { point(...edge[i]!, r / rows); uv.push(long[i]!, (r / rows) * depth); }
  for (let r = 0; r < rows; r++) for (let i = 0; i + 1 < across; i++) { const q = r * across + i, n = q + across; index.push(q, q + 1, n, q + 1, n + 1, n); }
  // A hátfal: a perem gyűrűi a padló közepére húzva, dudorokkal.
  const rings = 5, back = position.slice(rows * across * 3), base = position.length / 3;
  // A perem pontjai külön is kellenek: a hátfalon a kőzet képe síkban fut.
  for (let i = 0; i < across; i++) { position.push(back[i * 3]!, back[i * 3 + 1]!, back[i * 3 + 2]!); uv.push(back[i * 3 + 2]!, back[i * 3 + 1]!); }
  for (let r = 1; r <= rings; r++) for (let i = 0; i < across; i++) {
    const k = r / rings, cy = floor - 0.05, y = back[i * 3 + 1]!, z = back[i * 3 + 2]!, ny = y + (cy - y) * k, nz = z + (NICHE.z - z) * k;
    position.push(back[i * 3]! - 0.05 * Math.sin((k * Math.PI) / 2) + 0.055 * Math.min(1, 2 * k) * wave(nz * 1.3, ny * 0.9), ny, nz);
    uv.push(nz, ny);
    const q = base + (r - 1) * across + i;
    if (i + 1 < across) index.push(q, q + 1, q + across, q + 1, q + across + 1, q + across);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A sáros járatfenék. */
export function tunnelGround(): BufferGeometry {
  const n = 12, side = T.half + 0.12;
  const main = sweep(FROM - 0.02, T.dark, T.step, (s) => Array.from({ length: n + 1 }, (_, i) => { const off = -side + (2 * side * i) / n; return [off, uneven(s, off), off] as const; }));
  // A fülke alja a járat szélétől befelé.
  const deep = NICHE.back - T.x - 0.1, niche = sweep(NICHE.from - 0.05, NICHE.to + 0.05, 0.13, (s) => Array.from({ length: n + 1 }, (_, i) => { const off = deep + ((-side - deep) * i) / n; return [off, uneven(s, Math.max(off, -side)) + 0.008 * wave(s * 1.4, off * 2) * Math.min(1, (-side - off) * 4), off] as const; }));
  const g = mergeGeometries([main, niche]);
  main.dispose(); niche.dispose();
  return g;
}

/** Víz a sínek közt és mellett: a foltjait az anyag rajzolja ki. */
export function tunnelWater(): BufferGeometry {
  const { from, to, half, lift } = T.water;
  return sweep(from, to, 0.5, () => [[-half, lift, -half], [0, lift, 0], [half, lift, half]]);
}

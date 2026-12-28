import { BufferGeometry, Float32BufferAttribute } from 'three';
import { CELLAR, TUNNEL as T } from '../config';
import { tunnelAt, tunnelFloor } from './cellarPlan';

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
  return sweep(FROM, T.dark, T.step / 1.6, (s) => outline.map(([x, y], i) => {
    const d = Math.hypot(x, y - height * 0.45), k = 1 + (rough * (0.55 + 0.5 * wave(s, i * 0.41))) / d;
    return [x * k, y < 0 ? y : height * 0.45 + (y - height * 0.45) * k, long[i]!] as const;
  }));
}

/** A sáros járatfenék. */
export function tunnelGround(): BufferGeometry {
  const n = 12, side = T.half + 0.12;
  return sweep(FROM - 0.02, T.dark, T.step, (s) => Array.from({ length: n + 1 }, (_, i) => { const off = -side + (2 * side * i) / n; return [off, uneven(s, off), off] as const; }));
}

/** Víz a sínek közt és mellett: a foltjait az anyag rajzolja ki. */
export function tunnelWater(): BufferGeometry {
  const { from, to, half, lift } = T.water;
  return sweep(from, to, 0.5, () => [[-half, lift, -half], [0, lift, 0], [half, lift, half]]);
}

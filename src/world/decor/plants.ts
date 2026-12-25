import { BufferGeometry, Euler, Float32BufferAttribute, Matrix4, Vector3 } from 'three';
import type { DECOR, PlantKind } from '../../config';
import { type Kit, shade } from './Kit';

const GOLDEN = 2.39996;
type Shape = (t: number) => number;
const oval: Shape = (t) => Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)) ** 0.8;
const strap: Shape = (t) => Math.min(1, 0.55 + t * 1.2) * (1 - Math.max(0, t - 0.72) / 0.28) ** 0.7;

/** Ívelt levél a +Z irányba: a közepén hajtott, a vége lehajlik. */
function leaf(length: number, width: number, shape: Shape, droop: number, fold: number, segments = 5): BufferGeometry {
  const position: number[] = [], index: number[] = [];
  let y = 0, z = 0;
  for (let s = 0; s <= segments; s++) {
    const t = s / segments, half = (width / 2) * Math.max(0.02, shape(t)), a = droop * t;
    position.push(-half, y + fold * half, z, 0, y, z, half, y + fold * half, z);
    y -= (Math.sin(a) * length) / segments;
    z += (Math.cos(a) * length) / segments;
    if (s < segments) for (let e = 0; e < 2; e++) { const c = s * 3 + e; index.push(c, c + 3, c + 1, c + 1, c + 3, c + 4); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Cserepes szobanövény. A `size` a teljes magassága. */
export function plant(k: Kit, p: (typeof DECOR.plants)[number]): void {
  k.at({ x: p.x, y: p.y, z: p.z, yaw: 0 });
  const kind: PlantKind = p.kind, big = p.y === 0, pot = big ? 0.15 : Math.min(0.085, p.size * 0.2), high = pot * (big ? 1.65 : 1.5);
  const glazed = kind === 'poinsettia' || kind === 'ivy';
  k.lathe(glazed ? 'gloss' : 'matte', 0, 0, 0, [[0, 0], [pot * 0.7, 0], [pot * 0.94, high * 0.8], [pot * 1.04, high * 0.8], [pot * 1.04, high], [pot * 0.92, high], [pot * 0.9, high * 0.88]], glazed ? 0xb9ad92 : 0x9a5232, 20);
  k.tube('matte', 0, 0, 0, pot * 1.12, pot * 1.2, 0.012, 0x7a4028, 20);
  k.tube('matte', 0, high * 0.8, 0, pot * 0.88, pot * 0.9, high * 0.08, 0x2a1d14, 16);
  const m = new Matrix4(), at = new Vector3(), turn = new Euler();
  /** `lift`: az emelkedése a vízszintestől, radiánban. */
  const put = (g: BufferGeometry, x: number, y: number, z: number, yaw: number, lift: number, color: number, kindOf: 'leaf' | 'gloss' = 'leaf') => {
    m.makeRotationFromEuler(turn.set(-lift, yaw, 0, 'YXZ')).setPosition(at.set(x, y, z));
    k.add(kindOf, g.applyMatrix4(m), shade(color, 0.8 + k.rnd() * 0.45));
  };
  const top = p.size - high;
  if (kind === 'rubber') {
    for (const [sx, sz, h] of [[-0.03, 0, top], [0.045, 0.02, top * 0.68]] as const) {
      k.tube('matte', sx, high * 0.85, sz, 0.012, 0.006, h * 0.94, 0x5a4630, 7);
      const n = Math.round(h * 15);
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), long = 0.25 - 0.09 * t;
        put(leaf(long, long * 0.48, oval, 0.75, 0.25), sx, high + h * (0.16 + 0.78 * t), sz, i * GOLDEN, 0.35 + 0.75 * t, 0x2c5a2c);
      }
    }
  } else if (kind === 'snake') {
    for (let i = 0; i < 13; i++) {
      const a = i * GOLDEN, r = pot * 0.6 * Math.sqrt(i / 13), long = top * (0.62 + 0.4 * k.rnd()), w = p.size * 0.075;
      const yaw = a, lift = 1.38 + 0.14 * k.rnd(), x = Math.sin(a) * r, z = Math.cos(a) * r;
      put(leaf(long, w * 1.18, strap, 0.05, 0.35, 6), x, high * 0.88, z, yaw, lift, 0xa3a04e);
      put(leaf(long * 0.985, w * 0.84, strap, 0.05, 0.36, 6), x + Math.sin(yaw) * 0.0015, high * 0.88 + 0.002, z + Math.cos(yaw) * 0.0015, yaw, lift, 0x2f5535);
    }
  } else if (kind === 'fern') {
    for (let i = 0; i < 30; i++) {
      const lift = 0.45 + 0.95 * k.rnd(), long = p.size * (0.7 + 0.35 * k.rnd()), yaw = i * GOLDEN;
      // Szárnyalt levél: egymás utáni rövid levélkék az íven.
      const n = 9;
      let y = high * 0.88, r = 0, a = lift;
      for (let s = 0; s < n; s++) {
        const step = (long * 0.62) / n, w = p.size * 0.16 * Math.sin(Math.PI * (0.16 + (0.84 * (s + 0.5)) / n));
        put(leaf(w, w * 0.32, oval, 0.4, 0.1, 2), Math.sin(yaw) * r, y, Math.cos(yaw) * r, yaw + 1.15, 0.1, 0x4d7a36);
        put(leaf(w, w * 0.32, oval, 0.4, 0.1, 2), Math.sin(yaw) * r, y, Math.cos(yaw) * r, yaw - 1.15, 0.1, 0x4d7a36);
        y += Math.sin(a) * step; r += Math.cos(a) * step; a -= 0.21;
      }
    }
  } else if (kind === 'ivy') {
    for (let i = 0; i < 9; i++) {
      // A szoba felé (+X) és oldalra futó indák, a polc szélén túl lelógnak.
      const yaw = Math.PI / 2 + (i - 4) * 0.3, hang = p.size * (0.35 + 0.65 * k.rnd());
      let x = 0, z = 0, y = high;
      for (let s = 0; s < 14; s++) {
        const out = s < 5;
        x += Math.sin(yaw) * (out ? 0.042 : 0.004); z += Math.cos(yaw) * (out ? 0.03 : 0.003); y += s < 2 ? 0.012 : out ? -0.006 : -hang / 9;
        put(leaf(0.062, 0.052, oval, 0.8, 0.15, 3), x, y, z, yaw + (s % 2 ? 0.9 : -0.9), 0.1 - 0.4 * k.rnd(), 0x4f7d3a);
      }
    }
  } else {
    // Muskátli vagy mikulásvirág: szárakon kerekded levelek, felül virág.
    const red = kind === 'poinsettia', stems = red ? 7 : 8;
    for (let i = 0; i < stems; i++) {
      const a = i * GOLDEN, r = pot * (i === 0 ? 0 : red ? 0.95 : 0.85), h = top * (0.62 + 0.28 * k.rnd()) * (i === 0 ? 1.08 : 1), x = Math.sin(a) * r, z = Math.cos(a) * r;
      for (let s = 0; s < 7; s++) put(leaf(p.size * 0.2, p.size * (red ? 0.11 : 0.17), oval, 0.7, 0.2, 4), x * (0.4 + s * 0.08), high + h * (0.12 + s * 0.11), z * (0.4 + s * 0.08), a + s * GOLDEN, 0.5, red ? 0x2c5a30 : 0x4a7a34);
      k.tube('matte', x * 0.7, high * 0.85, z * 0.7, 0.004, 0.003, h * 0.95, 0x55703a, 5);
      if (red) for (let s = 0; s < 11; s++) put(leaf(p.size * (s < 6 ? 0.2 : 0.13), p.size * 0.085, oval, 0.6, 0.2, 4), x * 0.8, high + h * 0.95 + (s < 6 ? 0 : 0.006), z * 0.8, s * GOLDEN + i, s < 6 ? 0.18 : 0.5, 0xa3201a);
      else if (i % 2 === 0) for (let s = 0; s < 12; s++) put(leaf(0.02, 0.019, oval, 0.4, 0.2, 2), x * 0.85 + Math.sin(s * GOLDEN) * 0.012, high + h * 1.02 + (s % 3) * 0.007, z * 0.85 + Math.cos(s * GOLDEN) * 0.012, s * GOLDEN, 0.6, 0xb8322a);
    }
  }
}

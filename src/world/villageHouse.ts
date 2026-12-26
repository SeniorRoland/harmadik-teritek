import {
  type BufferGeometry, BufferGeometry as Geometry, Color, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Matrix4,
  PlaneGeometry, Shape, SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type VillageHouse, VILLAGE as V } from '../config';
import { boxesGeometry, metricUv } from './boxes';
import type { Box } from './layout';
import { seeded } from './random';

export type BucketId = 'plaster' | 'wood' | 'snow' | 'brick';
const tint = new Color();

/** Felületenként egy közös háló, csúcsonkénti színnel: az egész falu néhány rajzolási hívás. */
export class Buckets {
  private readonly parts = new Map<BucketId | 'glass', BufferGeometry[]>();
  readonly place = new Matrix4();

  add(id: BucketId, source: BufferGeometry, color = 0xffffff, brighter = 1): void {
    const g = source.index ? source.toNonIndexed() : source;
    metricUv(g);
    const count = g.getAttribute('position').count, colors = new Float32Array(count * 3);
    tint.set(color).multiplyScalar(brighter);
    for (let i = 0; i < count; i++) tint.toArray(colors, i * 3);
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    this.push(id, g);
  }
  box(id: BucketId, boxes: readonly Box[], color?: number): void { this.add(id, boxesGeometry(boxes), color); }
  /** Ablaküveg: `look` = világít-e, egyedi szám, van-e mögötte karácsonyfa. */
  glass(w: number, h: number, x: number, y: number, z: number, look: readonly [number, number, number]): void {
    const g = new PlaneGeometry(w, h).toNonIndexed().translate(x, y, z), n = g.getAttribute('position').count;
    g.setAttribute('look', new Float32BufferAttribute(Array.from({ length: n }, () => look).flat(), 3));
    this.push('glass', g);
  }
  merged(id: BucketId | 'glass'): BufferGeometry { return mergeGeometries(this.parts.get(id) ?? []); }

  private push(id: BucketId | 'glass', g: BufferGeometry): void {
    g.applyMatrix4(this.place);
    const list = this.parts.get(id);
    if (list) list.push(g); else this.parts.set(id, [g]);
  }
}

/** Nyeregtető rétege: a gerinc merőleges az utcára. */
function gableLayer(half: number, y: number, rise: number, from: number, to: number, z0: number, z1: number): BufferGeometry {
  const slope = rise / (half - V.overhang), eave = y - V.overhang * slope, peak = y + rise;
  const s = new Shape();
  s.moveTo(-half, eave + from); s.lineTo(0, peak + from); s.lineTo(half, eave + from);
  s.lineTo(half, eave + to); s.lineTo(0, peak + to); s.lineTo(-half, eave + to);
  s.closePath();
  return new ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);
}

/** Sátortető rétege: függőleges perem és négy lejtő. */
function tentLayer(hw: number, hd: number, y0: number, y1: number, rise: number, z: number): BufferGeometry {
  const r = Math.max(0, hw - hd), top = y1 + rise;
  const [a, b, c, d] = [[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd]] as [number, number][];
  const p: number[] = [];
  const tri = (...v: [number, number, number][]) => { for (const q of v) p.push(...q); };
  const at = (q: [number, number], y: number): [number, number, number] => [q[0], y, q[1]];
  const L: [number, number, number] = [-r, top, 0], R: [number, number, number] = [r, top, 0];
  for (const [u, v] of [[a, b], [b, c], [c, d], [d, a]] as const) tri(at(u!, y0), at(v!, y0), at(v!, y1), at(u!, y0), at(v!, y1), at(u!, y1));
  tri(at(a!, y1), at(b!, y1), R, at(a!, y1), R, L);
  tri(at(b!, y1), at(c!, y1), R);
  tri(at(c!, y1), at(d!, y1), L, at(c!, y1), L, R);
  tri(at(d!, y1), at(a!, y1), L);
  tri(at(a!, y0), at(c!, y0), at(b!, y0), at(a!, y0), at(d!, y0), at(c!, y0));
  const g = new Geometry();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g.translate(0, 0, z);
}

/** Egy falusi ház a `place` helyén. A helyi +Z az utca, a homlokzat a z = 0 síkban van. A kémény tetejét adja vissza. */
export function buildHouse(b: Buckets, h: VillageHouse, seed: number): { x: number; y: number; z: number } {
  const rnd = seeded(seed * 131), hw = h.width / 2, H = V.wallHeight, d = h.depth, o = V.overhang;
  const rise = h.width * V.rise[h.roof], { window: W, door: D } = V;
  const wall = new Color(h.wall), dark = wall.clone().multiplyScalar(0.55).getHex(), light = wall.clone().lerp(new Color(0xffffff), 0.45).getHex();
  b.box('plaster', [{ x0: -hw, x1: hw, y0: 0, y1: H, z0: -d, z1: 0 }], h.wall);
  b.box('plaster', [{ x0: -hw - 0.05, x1: hw + 0.05, y0: 0, y1: V.plinth, z0: -d - 0.05, z1: 0.05 }], dark);
  b.box('plaster', [
    { x0: -hw - 0.03, x1: -hw + 0.28, y0: V.plinth, y1: H, z0: -0.28, z1: 0.03 }, { x0: hw - 0.28, x1: hw + 0.03, y0: V.plinth, y1: H, z0: -0.28, z1: 0.03 },
    { x0: -hw - 0.04, x1: hw + 0.04, y0: H - 0.2, y1: H, z0: -d - 0.04, z1: 0.04 },
  ], light);

  // Tető, rajta vastag hó, az ereszen csatorna és jégcsapok.
  const { roofThickness: t, snow } = V, reach = hw + o;
  let peakAt: (x: number, z: number) => number;
  if (h.roof === 'gable') {
    const s = new Shape();
    s.moveTo(-hw, H); s.lineTo(0, H + rise); s.lineTo(hw, H); s.closePath();
    b.add('plaster', new ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d), h.wall);
    b.add('wood', gableLayer(reach, H, rise, 0, t, -d - o, o), h.trim);
    b.add('snow', gableLayer(reach - 0.03, H, rise, t, t + snow, -d - o + 0.05, o - 0.05));
    peakAt = (x) => H + rise * (1 - Math.abs(x) / hw);
    const attic = H + rise * 0.36;
    b.box('wood', frame(-0.36, 0.36, attic - 0.3, attic + 0.3, 0.06, 0.03), h.trim);
    b.glass(0.7, 0.58, 0, attic, 0.012, [0, rnd(), 0]);
  } else {
    const hd = d / 2;
    b.add('wood', tentLayer(reach, hd + o, H, H + t, rise, -hd), h.trim);
    b.add('snow', tentLayer(reach - 0.04, hd + o - 0.04, H + t, H + t + snow, rise, -hd));
    peakAt = (x, z) => H + rise * Math.min(1, (reach - Math.abs(x)) / reach, 1 - Math.abs(z + hd) / (hd + o));
  }
  const slope = rise / hw, eaveY = h.roof === 'gable' ? H - o * slope : H;
  for (const e of [-1, 1]) {
    b.add('wood', new CylinderGeometry(0.06, 0.06, d + 2 * o, 8, 1, true).rotateX(Math.PI / 2).translate(e * (reach + 0.05), eaveY + 0.03, -d / 2), 0x6f7376);
    b.add('wood', new CylinderGeometry(0.045, 0.045, H - 0.2, 8, 1, true).translate(e * (hw + 0.09), H / 2, 0.09), 0x6f7376);
  }
  const icicle = (x: number, y: number, z: number) => {
    const { min, max, radius } = V.icicles, length = min + (max - min) * rnd() ** 2.5;
    b.add('snow', new ConeGeometry(radius * (0.7 + length * 2), length, 5, 1, true).rotateX(Math.PI).translate(x, y - length / 2, z), 0xa9c3da);
  };
  if (h.roof === 'tent') for (let x = -reach; x < reach; x += V.icicles.spacing * (0.6 + rnd())) icicle(x, eaveY + 0.02, o - 0.02);
  for (const e of [-1, 1]) for (let z = o; z > -d * 0.6; z -= V.icicles.spacing * (0.7 + rnd())) icicle(e * reach, eaveY + 0.02, z);

  // Kémény koszorúval és hósapkával.
  const cx = hw * 0.32, cz = -d * 0.55, cw = 0.27, base = peakAt(cx, cz) - 0.5, tip = H + rise + 0.75;
  b.box('brick', [
    { x0: cx - cw, x1: cx + cw, y0: base, y1: tip, z0: cz - cw, z1: cz + cw },
    { x0: cx - cw - 0.05, x1: cx + cw + 0.05, y0: tip - 0.13, y1: tip, z0: cz - cw - 0.05, z1: cz + cw + 0.05 },
  ]);
  if (!h.smoke) b.box('snow', [{ x0: cx - cw - 0.04, x1: cx + cw + 0.04, y0: tip, y1: tip + 0.12, z0: cz - cw - 0.04, z1: cz + cw + 0.04 }]);

  // Ablakok az utcán: keret, osztó, párkány hóval, kihajtott zsaluk. A sátortetős házon középen az ajtó is itt nyílik.
  const door = h.roof === 'tent', slots = h.lit.length + (door ? 1 : 0), step = h.width / slots, doorSlot = door ? 1 : -1;
  for (let s = 0, w = 0; s < slots; s++) {
    const x = -hw + step * (s + 0.5);
    if (s === doorSlot) { entrance(b, x, h.trim, D); continue; }
    const lit = h.lit[w++]!;
    windowAt(b, x, h, lit, [lit ? 1 : 0, rnd(), h.extra === 'tree' && lit && s === slots - 1 ? 1 : 0], W);
  }
  // Az udvar felőli oldalon is van ablak: a sorban végigsétálva ez is látszik.
  const side = new Matrix4().copy(b.place);
  for (const e of [-1, 1]) {
    b.place.copy(side).multiply(new Matrix4().makeRotationY((e * Math.PI) / 2).setPosition(e * hw, 0, -d * 0.3));
    const lit = e < 0 && h.lit[0] === true;
    windowAt(b, 0, h, lit, [lit ? 1 : 0, rnd(), 0], W);
    if (!door && e > 0) entrance(b, -d * 0.28, h.trim, D);
  }
  b.place.copy(side);
  extras(b, h, rnd);
  return { x: cx, y: tip, z: cz };
}

/** Négy léc egy nyílás körül. */
function frame(x0: number, x1: number, y0: number, y1: number, size: number, out: number): Box[] {
  const z = { z0: 0, z1: out };
  return [
    { x0: x0 - size, x1: x0, y0: y0 - size, y1: y1 + size, ...z }, { x0: x1, x1: x1 + size, y0: y0 - size, y1: y1 + size, ...z },
    { x0, x1, y0: y1, y1: y1 + size, ...z }, { x0, x1, y0: y0 - size, y1: y0, ...z },
  ];
}

function windowAt(b: Buckets, x: number, h: VillageHouse, lit: boolean, look: readonly [number, number, number], W: typeof V.window): void {
  const x0 = x - W.width / 2, x1 = x + W.width / 2, y0 = W.sill, y1 = W.sill + W.height, bar = 0.028, my = y0 + W.height * 0.68;
  b.box('wood', frame(x0, x1, y0, y1, W.trim, 0.055), h.trim);
  b.box('wood', [
    { x0: x - bar, x1: x + bar, y0, y1, z0: 0.015, z1: 0.045 }, { x0, x1, y0: my - bar, y1: my + bar, z0: 0.015, z1: 0.045 },
    { x0: x0 - 0.16, x1: x1 + 0.16, y0: y0 - W.trim - 0.05, y1: y0 - W.trim, z0: 0, z1: 0.17 },
  ], h.trim);
  b.box('snow', [{ x0: x0 - 0.14, x1: x1 + 0.14, y0: y0 - W.trim, y1: y0 - W.trim + 0.075, z0: 0.03, z1: 0.16 }, { x0: x0 - 0.1, x1: x1 + 0.1, y0: y1 + W.trim, y1: y1 + W.trim + 0.04, z0: 0, z1: 0.055 }]);
  // Zsalu lécekkel; a sötét ablakoknál behajtva.
  const w = W.width / 2;
  for (const e of [-1, 1]) {
    const c = lit ? x + e * (W.width / 2 + W.trim + w / 2 + 0.02) : x + (e * w) / 2, z = lit ? 0.02 : 0.06;
    b.box('wood', frame(c - w / 2 + 0.05, c + w / 2 - 0.05, y0 + 0.05, y1 - 0.05, 0.05, 0.035).map((q) => ({ ...q, z0: q.z0 + z, z1: q.z1 + z })), h.trim);
    b.box('wood', Array.from({ length: 13 }, (_, i) => {
      const y = y0 + 0.07 + (i * (W.height - 0.14)) / 13;
      return { x0: c - w / 2 + 0.05, x1: c + w / 2 - 0.05, y0: y, y1: y + 0.065, z0: z, z1: z + 0.022 };
    }), h.trim);
  }
  b.glass(W.width, W.height, x, (y0 + y1) / 2, 0.012, look);
}

function entrance(b: Buckets, x: number, trim: number, D: typeof V.door): void {
  const w = D.width / 2, y0 = 0.32, y1 = y0 + D.height;
  b.box('wood', [{ x0: x - w, x1: x + w, y0, y1, z0: 0, z1: 0.03 }, ...frame(x - w, x + w, y0, y1, 0.1, 0.07)], trim);
  const panel = new Color(trim).multiplyScalar(1.35).getHex();
  b.box('wood', [[0.14, 0.85], [1, 1.9]].flatMap(([a, c]) => [-1, 1].map((e) => ({ x0: x + e * w * 0.48 - 0.17, x1: x + e * w * 0.48 + 0.17, y0: y0 + a!, y1: y0 + c!, z0: 0.03, z1: 0.045 }))), panel);
  b.box('plaster', [{ x0: x - 0.8, x1: x + 0.8, y0: 0, y1: 0.16, z0: 0, z1: 0.95 }, { x0: x - 0.7, x1: x + 0.7, y0: 0.16, y1: 0.32, z0: 0, z1: 0.55 }], 0x8d8a82);
  b.box('snow', [{ x0: x - 0.78, x1: x + 0.78, y0: 0.16, y1: 0.22, z0: 0.55, z1: 0.93 }]);
  // Előtető két konzollal.
  b.box('wood', [{ x0: x - 0.85, x1: x + 0.85, y0: y1 + 0.22, y1: y1 + 0.29, z0: 0, z1: 0.9 }, { x0: x - 0.8, x1: x - 0.74, y0: y1 + 0.1, y1: y1 + 0.22, z0: 0, z1: 0.75 }, { x0: x + 0.74, x1: x + 0.8, y0: y1 + 0.1, y1: y1 + 0.22, z0: 0, z1: 0.75 }], trim);
  b.box('snow', [{ x0: x - 0.83, x1: x + 0.83, y0: y1 + 0.29, y1: y1 + 0.43, z0: 0, z1: 0.88 }]);
}

function extras(b: Buckets, h: VillageHouse, rnd: () => number): void {
  if (h.extra === 'bench') {
    b.box('wood', [{ x0: -0.8, x1: 0.8, y0: 0.42, y1: 0.47, z0: 0.35, z1: 0.75 }, { x0: -0.65, x1: -0.55, y0: 0, y1: 0.42, z0: 0.4, z1: 0.7 }, { x0: 0.55, x1: 0.65, y0: 0, y1: 0.42, z0: 0.4, z1: 0.7 }], 0x6a5440);
    b.box('snow', [{ x0: -0.78, x1: 0.78, y0: 0.47, y1: 0.58, z0: 0.37, z1: 0.73 }]);
  } else if (h.extra === 'logs') {
    const x = h.width / 2 + 0.75;
    for (let row = 0; row < 7; row++) for (let i = 0; i < 12; i++) {
      const r = 0.075 + rnd() * 0.03;
      b.add('wood', new CylinderGeometry(r, r, 0.9, 7).rotateZ(Math.PI / 2).translate(x, 0.09 + row * 0.165, -0.6 - i * 0.185 - (row % 2) * 0.09), [0x8a7458, 0x75614a, 0x9a8465][Math.floor(rnd() * 3)]);
    }
    b.box('snow', [{ x0: x - 0.47, x1: x + 0.47, y0: 1.18, y1: 1.33, z0: -2.85, z1: -0.5 }]);
  } else if (h.extra === 'snowman') {
    const x = -h.width / 2 + 1.4, z = 2.5;
    for (const [y, r] of [[0.42, 0.5], [1.12, 0.36], [1.65, 0.24]] as const) b.add('snow', new SphereGeometry(r, 18, 14).translate(x, y, z));
    b.add('wood', new ConeGeometry(0.035, 0.24, 7).rotateX(Math.PI / 2).translate(x, 1.66, z + 0.34), 0xd9702a);
    for (const [dx, y, r] of [[-0.08, 1.73, 0.225], [0.08, 1.73, 0.225], [0, 1.28, 0.33], [0, 1.1, 0.36]] as const) b.add('wood', new SphereGeometry(0.025, 7, 5).translate(x + dx, y, z + r), 0x14110f);
    b.add('wood', new CylinderGeometry(0.17, 0.2, 0.26, 12).translate(x, 1.96, z), 0x33363c);
    for (const e of [-1, 1]) b.add('wood', new CylinderGeometry(0.012, 0.02, 0.75, 5).rotateZ(-e * 1.05).translate(x + e * 0.62, 1.36, z), 0x4a3a2a);
  }
}

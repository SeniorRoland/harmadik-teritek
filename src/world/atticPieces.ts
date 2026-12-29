import { type BufferGeometry, BufferGeometry as Geometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, LatheGeometry, PlaneGeometry, Shape, SphereGeometry, TorusGeometry, Vector2 } from 'three';
import { ATTIC as A, BARREL } from '../config';
import { boxStand } from './atticLayout';
import type { LoftKit } from './decor/LoftKit';
import { shade } from './decor/Kit';

/** A textúrára szorzódó színek. */
const SHEET = 0xb9b2a4, IRON = 0xa8a29c, HIDE = 0x8a5a3a, BRASS = 0xc9a45c, PAPER = 0xcbbd9c, C = A.clutter;

/** Egy bútorra terített lepel: a tetejét a `top` adja (−1..1 helyi egységben), a szélén ráncokban lóg le. */
function drape(w: number, d: number, top: (u: number, v: number) => number, seed: number): BufferGeometry {
  const around = 144, over = 26, down = 9, p: number[] = [], index: number[] = [], rows = over + down + 1;
  // Lekerekített téglalap körvonala.
  const edge = (a: number): [number, number] => { const c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 7 + Math.abs(s) ** 7) ** (-1 / 7); return [c * k, s * k]; };
  const fold = (a: number) => 0.5 + 0.3 * Math.sin(a * 11 + seed) + 0.2 * Math.sin(a * 23 + seed * 2.3);
  for (let j = 0; j < rows; j++) for (let i = 0; i < around; i++) {
    const a = (i / around) * Math.PI * 2, [u, v] = edge(a), r = Math.min(1, j / over), height = top(u * r, v * r);
    const drop = Math.max(0, (j - over) / down), out = 1 + drop * (0.05 + 0.13 * fold(a)), sag = 0.012 * Math.sin(u * r * 5 + seed) * Math.sin(v * r * 4);
    p.push((u * r * out * w) / 2, (height + sag) * (1 - drop) + 0.012 * drop, (v * r * out * d) / 2);
  }
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < around; i++) {
    const a = j * around + i, b = j * around + ((i + 1) % around), c = a + around, e = b + around;
    index.push(a, b, c, b, e, c);
  }
  const g = new Geometry();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Karosszék alakja a lepel alatt: ülés, két karfa, háttámla (a −Z oldalon). */
function chairTop(u: number, v: number): number {
  const step = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
  return Math.max(0.47, 0.47 + 0.18 * step(0.55, 0.8, Math.abs(u)), 0.47 + 0.55 * step(-0.35, -0.68, v));
}

/** Vasalt láda: hordófedeles forma helyett lapos, pántokkal, szögsorral, bőr fogantyúval. */
function trunk(k: LoftKit): void {
  const { x, z, yaw, size: [w, h, d] } = A.trunk, X = w / 2, Z = d / 2, lid = h * 0.72, rows = 3, high = (lid - 0.03) / rows;
  k.at({ x, z, yaw });
  k.box('timber', -X + 0.012, X - 0.012, 0.03, lid, -Z + 0.012, Z - 0.012, 0x5a5048);
  for (let i = 0; i < rows; i++) for (const s of [-1, 1]) {
    const y = 0.03 + i * high, tone = shade(0xc9a98c, 0.8 + k.rnd() * 0.3);
    k.box('timber', -X, X, y + 0.002, y + high - 0.002, s > 0 ? Z - 0.016 : -Z, s > 0 ? Z : -Z + 0.016, tone);
    k.box('timber', s > 0 ? X - 0.014 : -X, s > 0 ? X : -X + 0.014, y + 0.002, y + high - 0.002, -Z + 0.016, Z - 0.016, tone);
  }
  k.box('timber', -X - 0.008, X + 0.008, lid + 0.005, h - 0.02, -Z - 0.008, Z + 0.008, 0xb99a7e);
  for (let i = 0; i < 4; i++) k.box('timber', -X - 0.008, X + 0.008, h - 0.02, h, -Z - 0.008 + (i * (d + 0.016)) / 4 + 0.0015, -Z - 0.008 + ((i + 1) * (d + 0.016)) / 4 - 0.0015, shade(0xc9a98c, 0.8 + k.rnd() * 0.3));
  for (const e of [-0.31, 0.31]) {
    k.box('iron', e - 0.022, e + 0.022, 0.02, h + 0.004, -Z - 0.012, Z + 0.012, IRON);
    for (const s of [-1, 1]) k.nails([e, 0.06, s * (Z + 0.012)], [e, h - 0.03, s * (Z + 0.012)], 5);
    k.nails([e, h + 0.004, -Z + 0.03], [e, h + 0.004, Z - 0.03], 5);
  }
  for (const s of [-1, 1]) for (const t of [-1, 1]) for (const y of [0.02, lid - 0.05]) {
    k.box('iron', s * X - (s > 0 ? 0.07 : 0.004), s * X + (s > 0 ? 0.004 : 0.07), y, y + 0.06, t * Z - 0.004, t * Z + 0.004, IRON);
    k.box('iron', s * X - 0.004, s * X + 0.004, y, y + 0.06, t * Z - (t > 0 ? 0.07 : 0.004), t * Z + (t > 0 ? 0.004 : 0.07), IRON);
  }
  for (const s of [-1, 1]) {
    k.box('iron', -0.045, 0.045, lid - 0.08, lid + 0.06, s * (Z + 0.006) - 0.008, s * (Z + 0.006) + 0.008, 0x8f8880);
    k.add('leather', new TorusGeometry(0.065, 0.011, 7, 16, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(s * (X + 0.012), lid * 0.66, 0), 0x6b4630);
    k.nails([s * (X + 0.012), lid * 0.67, -0.065], [s * (X + 0.012), lid * 0.67, 0.065], 2, 0.011);
  }
}

/** Antal sisakja: préselt bőr kupola, karima, lámpatartó. A bilétát külön kép adja. */
function helmet(k: LoftKit): void {
  const { x, y, z } = A.helmet;
  k.at({ x, y, z, yaw: 196 });
  k.lathe('leather', 0, 0, 0, [[0.158, 0.012], [0.16, 0.018], [0.124, 0.034], [0.121, 0.07], [0.105, 0.11], [0.07, 0.137], [0.028, 0.148], [0, 0.149]], 0x5b4a3c, 28);
  k.add('iron', new CylinderGeometry(0.03, 0.036, 0.03, 16).rotateX(Math.PI / 2).translate(0, 0.075, 0.13), BRASS);
  k.add('gloss', new SphereGeometry(0.026, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0.075, 0.143), 0xcfc8b4);
  k.box('iron', -0.05, 0.05, 0.036, 0.046, 0.112, 0.126, BRASS);
  k.add('iron', new TorusGeometry(0.018, 0.0025, 5, 14).translate(0.075, 0.022, 0.128), IRON);
}

/** Régi gyerekszánkó, hajlított talppal. */
function sled(k: LoftKit): void {
  k.at(A.sled);
  const old = 0xc4a382;
  for (const s of [-1, 1]) {
    k.box('timber', -0.42, 0.3, 0.003, 0.035, s * 0.15 - 0.014, s * 0.15 + 0.014, old);
    k.add('timber', new TorusGeometry(0.14, 0.017, 6, 14, Math.PI * 0.62).rotateZ(-Math.PI / 2).translate(0.3, 0.157, s * 0.15), old);
    k.box('iron', -0.42, 0.3, -0.001, 0.004, s * 0.15 - 0.012, s * 0.15 + 0.012, IRON);
    for (const x of [-0.3, 0.16]) k.box('timber', x - 0.02, x + 0.02, 0.03, 0.22, s * 0.15 - 0.012, s * 0.15 + 0.012, shade(old, 0.9));
  }
  for (const x of [-0.3, 0.16]) k.box('timber', x - 0.025, x + 0.025, 0.2, 0.222, -0.18, 0.18, shade(old, 0.8));
  for (let i = 0; i < 5; i++) { k.box('timber', -0.42, 0.3, 0.222, 0.238, -0.17 + i * 0.07, -0.115 + i * 0.07, i % 2 ? 0xd0604a : 0xd8b48c); for (const x of [-0.3, 0.16]) k.nails([x, 0.238, -0.1425 + i * 0.07], [x, 0.238, -0.1425 + i * 0.07], 1, 0.004); }
}

/** Karton a karácsonyfadíszekkel: nyitott fülek, gömbök, egy kilógó girland. */
function carton(k: LoftKit): void {
  k.at(A.carton);
  const c = 0xc09a6c, [X, H, Z] = [0.26, 0.3, 0.19];
  for (const s of [-1, 1]) {
    k.box('card', s * X - 0.004, s * X + 0.004, 0, H, -Z, Z, c);
    k.box('card', -X, X, 0, H, s * Z - 0.004, s * Z + 0.004, shade(c, 0.93));
    k.box('card', s > 0 ? X : -X - 0.11, s > 0 ? X + 0.11 : -X, H - 0.012, H - 0.006, -Z, Z, shade(c, 1.08));
  }
  k.box('card', -X, X, 0.15, 0.16, -Z, Z, 0x7a6448);
  const balls = [0xa3281f, 0xc09a3c, 0x8f979c, 0x2f6a45, 0x7a2438];
  for (let i = 0; i < 13; i++) k.ball('gloss', -X + 0.06 + (i % 5) * 0.098 + k.rnd() * 0.02, 0.19 + (i > 9 ? 0.05 : 0) + k.rnd() * 0.02, -Z + 0.065 + Math.floor(i / 5) * 0.12, 0.032 + k.rnd() * 0.01, balls[i % 5]!);
  for (let i = 0; i < 16; i++) k.ball('gloss', X - 0.03 + Math.min(0.16, i * 0.022), H + 0.012 - Math.max(0, i - 6) ** 2 * 0.0033, 0.02 + 0.03 * Math.sin(i * 0.8), 0.011, 0xb08d3a);
}

/** Dunsztosüveg vagy palack, `tall` magasan. */
function jar(k: LoftKit, x: number, y: number, z: number, tall: number, color: number): void {
  const r = tall * 0.33;
  k.lathe('gloss', x, y, z, [[0, 0], [r * 0.95, 0], [r, tall * 0.08], [r, tall * 0.72], [r * 0.74, tall * 0.87], [r * 0.82, tall]], color, 16);
  if (tall < 0.2) k.tube('iron', x, y + tall, z, r * 0.88, r * 0.88, 0.012, IRON, 14);
}

/** Átkötött újság- vagy irathalom. */
function bundle(k: LoftKit, x: number, y: number, z: number, count: number, w = 0.3, d = 0.24): number {
  let top = y;
  for (let i = 0; i < count; i++) {
    const s = (k.rnd() - 0.5) * 0.024, t = (k.rnd() - 0.5) * 0.02, thick = 0.014 + k.rnd() * 0.022;
    k.box('card', x - w / 2 + s, x + w / 2 + s, top, top + thick - 0.0015, z - d / 2 + t, z + d / 2 + t, shade(PAPER, 0.65 + k.rnd() * 0.4));
    top += thick;
  }
  k.box('linen', x - 0.004, x + 0.004, y, top + 0.002, z - d / 2 - 0.013, z + d / 2 + 0.013, 0x8f7a56);
  return top;
}

/** Almásládák, újságkötegek, dunsztosüvegek. */
function crates(k: LoftKit): void {
  k.at(A.crates);
  for (const [x, y, tone] of [[-0.2, 0, 1], [0.21, 0, 0.85], [-0.17, 0.3, 1.1]] as const) {
    const c = shade(0xc8b090, tone);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      k.box('timber', x - 0.19, x + 0.19, y + 0.01 + i * 0.095, y + 0.09 + i * 0.095, s * 0.19 - 0.006, s * 0.19 + 0.006, c);
      k.box('timber', x + s * 0.185 - 0.006, x + s * 0.185 + 0.006, y + 0.01 + i * 0.095, y + 0.09 + i * 0.095, -0.184, 0.184, shade(c, 0.9));
      for (const e of [-1, 1]) k.nails([x + e * 0.175, y + 0.05 + i * 0.095, s * 0.196], [x + e * 0.175, y + 0.05 + i * 0.095, s * 0.196], 1, 0.0035);
    }
    k.box('timber', x - 0.18, x + 0.18, y, y + 0.012, -0.18, 0.18, shade(c, 0.6));
  }
  bundle(k, 0.21, 0.02, 0, 9);
  bundle(k, -0.17, 0.32, 0, 6);
  for (const [x, z] of [[0.12, -0.07], [0.27, 0.06]] as const) jar(k, x, 0.262, z, 0.16, 0x4e5f56);
}

/** A ládika alatti nagyobb láda. */
function stand(k: LoftKit): void {
  const b = boxStand;
  k.at({ x: 0, z: 0, yaw: 0 });
  for (let i = 0; i < 3; i++) { const d = (b.z1 - b.z0) / 3; k.box('timber', b.x0, b.x1, b.y1 - 0.022, b.y1, b.z0 + i * d + 0.001, b.z0 + (i + 1) * d - 0.001, shade(0xc2a180, 0.85 + k.rnd() * 0.25)); }
  for (let i = 0; i < 4; i++) k.box('timber', b.x0 + 0.01, b.x1 - 0.01, 0.01 + i * 0.107, 0.105 + i * 0.107, b.z0 + 0.01, b.z1 - 0.01, shade(0xb49474, 0.8 + k.rnd() * 0.35));
  for (const x of [b.x0 + 0.035, b.x1 - 0.035]) k.nails([x, 0.05, b.z0 + 0.01], [x, 0.38, b.z0 + 0.01], 4, 0.004);
}

/** Dongás hordó: élükkel összeérő, hasas dongák, besüllyesztett deszkafenék, szegecselt vasabroncsok. */
function barrel(k: LoftKit): void {
  k.at(C.barrel);
  const { staves, height: h, end, belly, thick, seam, head } = BARREL, turn = (Math.PI * 2) / staves, R = (y: number) => end + belly * (1 - (2 * y / h - 1) ** 2);
  const rows = Array.from({ length: 9 }, (_, i) => (i * h) / 8);
  for (let i = 0; i < staves; i++) {
    // Kívül fel, a peremen át, belül le: zárt keresztmetszet, két lapra törve.
    const top = h - k.rnd() * 0.006, ys = rows.map((y) => Math.min(y, top)), profile = [...ys.map((y) => [R(y), y] as const), ...[...ys].reverse().map((y) => [R(y) - thick, y] as const), [R(0), 0] as const];
    const g = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 2, i * turn + seam / 2, turn - seam).toNonIndexed();
    g.computeVertexNormals();
    k.add('timber', g, shade(0xb8967a, 0.72 + k.rnd() * 0.4));
  }
  // A rések mögött sötét van.
  k.lathe('timber', 0, 0, 0, rows.map((y) => [R(y) - thick * 0.7, y * 0.98 + 0.004] as const), 0x2a221b, staves);
  // A fenék deszkái a körív szerint vágva.
  const y = h - head, r = R(y) - thick * 0.6, boards = 5;
  for (let i = 0; i < boards; i++) {
    const at = (t: number) => Math.max(-r, Math.min(r, -r + ((i + t) * 2 * r) / boards + (t ? -0.001 : 0.001))), xs = Array.from({ length: 7 }, (_, n) => at(n / 6)), arc = (x: number) => Math.sqrt(Math.max(0, r * r - x * x));
    const shape = new Shape([...xs.map((x) => new Vector2(x, -arc(x))), ...[...xs].reverse().map((x) => new Vector2(x, arc(x)))]);
    k.add('timber', new ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y - 0.018 - k.rnd() * 0.002, 0), shade(0x9c8068, 0.8 + k.rnd() * 0.3));
  }
  for (const [at, wide] of BARREL.hoops) {
    const low = R(at - wide / 2) + 0.0005, high = R(at + wide / 2) + 0.0005, t = 0.003;
    const hoop = new LatheGeometry(([[low, -wide / 2], [low + t, -wide / 2], [high + t, wide / 2], [high, wide / 2]] as const).map(([q, v]) => new Vector2(q, at + v)), staves * 2).toNonIndexed();
    hoop.computeVertexNormals();
    k.add('iron', hoop, IRON);
    // Az abroncs átlapolása két szegeccsel.
    for (const e of [-1, 1]) k.ball('iron', Math.sin(at * 9 + e * 0.05) * (R(at) + t), at, Math.cos(at * 9 + e * 0.05) * (R(at) + t), 0.006, 0x8a8580, 1, 6);
  }
}

/** Bőrönd: bőr, sarokvasak, csatok, fogantyú. A lapja fekszik. */
function suitcase(k: LoftKit, y: number, w: number, h: number, d: number, color: number): void {
  const X = w / 2, Z = d / 2;
  k.box('leather', -X, X, y, y + h, -Z, Z, color);
  k.box('leather', -X - 0.003, X + 0.003, y + h * 0.58, y + h * 0.62, -Z - 0.003, Z + 0.003, shade(color, 0.45));
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.box('leather', s * X - 0.028, s * X + 0.028, y - 0.002, y + h + 0.002, t * Z - 0.028, t * Z + 0.028, shade(color, 0.6));
  for (const s of [-1, 1]) {
    k.box('leather', s * w * 0.27 - 0.017, s * w * 0.27 + 0.017, y - 0.003, y + h + 0.004, -Z - 0.005, Z + 0.005, shade(color, 0.7));
    k.box('iron', s * w * 0.27 - 0.023, s * w * 0.27 + 0.023, y + h * 0.42, y + h * 0.68, Z + 0.004, Z + 0.011, BRASS);
  }
  k.add('leather', new TorusGeometry(0.05, 0.009, 7, 14, Math.PI).rotateX(Math.PI / 2).translate(0, y + h * 0.52, Z), shade(color, 0.6));
}

function cases(k: LoftKit): void {
  const { x, z, yaw } = C.casesWest;
  k.at({ x, z, yaw }); suitcase(k, 0, 0.7, 0.19, 0.46, HIDE);
  k.at({ x: x + 0.02, z: z - 0.02, yaw: yaw + 9 }); suitcase(k, 0.195, 0.6, 0.16, 0.4, 0x6f6a58);
  k.at({ x, z: z + 0.02, yaw: yaw - 14 }); suitcase(k, 0.36, 0.46, 0.13, 0.32, 0x9a6440);
  bundle(k, -0.02, 0.495, 0, 4, 0.22, 0.17);
  const e = C.casesEast;
  k.at(e); suitcase(k, 0, 0.68, 0.2, 0.44, 0x75553c);
  k.at({ ...e, yaw: e.yaw + 11 }); suitcase(k, 0.205, 0.52, 0.15, 0.36, 0x545b50);
  k.lathe('iron', 0.1, 0.36, 0, [[0.09, 0], [0.12, 0.13], [0.127, 0.14], [0.12, 0.135], [0.085, 0.01], [0, 0.01]], 0xd4d6d0, 22);
}

/** A falnak támasztott képkeretek; az elsőben fakó, foltos lap. */
function frames(k: LoftKit): void {
  const { x, z, yaw } = C.frames;
  for (const [i, [w, h, lean, side]] of ([[0.72, 0.56, 11, 0], [0.46, 0.62, 16, 0.12], [0.4, 0.32, 23, -0.16]] as const).entries()) {
    k.at({ x: x + 0.05 + i * 0.06, z: z + side, yaw }, -lean);
    const t = 0.05, tone = [0xb08a5c, 0x7a624c, 0xc9a86a][i]!;
    for (const s of [-1, 1]) { k.box('timber', s * (w / 2 - t / 2) - t / 2, s * (w / 2 - t / 2) + t / 2, 0, h, 0, 0.026, tone); k.box('timber', -w / 2, w / 2, s < 0 ? 0 : h - t, s < 0 ? t : h, 0.002, 0.029, tone); }
    k.box('card', -w / 2 + t, w / 2 - t, t, h - t, 0.004, 0.01, [0x6b5a44, 0xa08a68, 0x54483a][i]);
  }
}

/** Zsákok: a szájuk összekötve, a hasuk leül. */
function sacks(k: LoftKit): void {
  const { x, z } = C.sacks;
  for (const [dx, dz, s, yaw, lean] of [[0.02, -0.18, 1, 20, 6], [-0.18, 0.26, 0.86, 80, -8], [0.26, 0.2, 0.75, 140, 10]] as const) {
    k.at({ x: x + dx, z: z + dz, yaw }, lean);
    const wide = [[0.02, 0], [0.2, 0.01], [0.245, 0.09], [0.235, 0.24], [0.2, 0.38], [0.12, 0.48], [0.045, 0.53], [0.05, 0.55], [0.1, 0.62], [0.085, 0.63]] as const;
    const g = new Geometry(), around = 28, p: number[] = [], uv: number[] = [], index: number[] = [];
    wide.forEach(([r, h], j) => { for (let i = 0; i <= around; i++) { const a = (i / around) * Math.PI * 2, bump = 1 + 0.05 * Math.sin(a * 3 + j) + (j > 4 ? 0.13 : 0.02) * Math.sin(a * 9 + j * 0.4); p.push(Math.cos(a) * r * bump * s * 1.1, h * s, Math.sin(a) * r * bump * s * 0.85); uv.push(i / around, j / wide.length); } });
    for (let j = 0; j < wide.length - 1; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, c = a + around + 1; index.push(a, c, a + 1, a + 1, c, c + 1); }
    g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
    k.add('linen', g, 0x9c8058, [1.4, 0.8]);
    k.add('linen', new TorusGeometry(0.05 * s, 0.008, 6, 16).rotateX(Math.PI / 2).translate(0, 0.535 * s, 0), 0x5f4a30);
  }
}

/** Feltekert szőnyegek egymás hátán. */
function carpets(k: LoftKit): void {
  k.at(C.carpets);
  for (const [y, z, r, long, tone] of [[0.13, 0, 0.13, 1.9, 0xc0a898], [0.115, 0.26, 0.115, 1.7, 0x9aa0a8], [0.325, 0.12, 0.105, 1.8, 0xb09078]] as const) {
    k.add('rug', new CylinderGeometry(r, r, long, 22, 1, true).rotateZ(Math.PI / 2).translate(0, y, z), tone, [r * 6.28, long]);
    for (const s of [-1, 1]) for (let i = 1; i <= 4; i++) k.add('linen', new TorusGeometry((r * i) / 4.4, r / 11, 4, 20).rotateY(Math.PI / 2).translate(s * (long / 2 - 0.012), y, z), shade(0x8a745c, i % 2 ? 1 : 0.6));
    for (const x of [-0.5, 0.55]) k.add('linen', new TorusGeometry(r + 0.004, 0.006, 5, 22).rotateY(Math.PI / 2).translate(x, y, z), 0xa89468);
  }
}

/** Ringó bölcső, benne összegyűrt lepedő. */
function cradle(k: LoftKit): void {
  k.at(C.cradle, 0, 3);
  const c = 0xc09c7c, slats = 9;
  for (const s of [-1, 1]) {
    k.box('timber', -0.4, 0.4, 0.16, 0.24, s * 0.2 - 0.009, s * 0.2 + 0.009, c);
    k.box('timber', -0.42, 0.42, 0.46, 0.495, s * 0.225 - 0.013, s * 0.225 + 0.013, c);
    for (let i = 0; i < slats; i++) { if (s > 0 && i === 5) continue; const x = -0.35 + (i * 0.7) / (slats - 1); k.bar('timber', [x, 0.22, s * 0.2], [x, 0.47, s * 0.225], 0.016, 0.016, shade(c, 0.9)); }
    k.box('timber', s * 0.405 - 0.012, s * 0.405 + 0.012, 0.13, s < 0 ? 0.66 : 0.54, -0.21, 0.21, shade(c, 0.95));
    k.add('timber', new TorusGeometry(0.62, 0.02, 6, 18, 0.9).rotateZ(-Math.PI / 2 - 0.45).rotateY(Math.PI / 2).translate(s * 0.33, 0.64, 0), shade(c, 0.8));
  }
  k.box('timber', -0.4, 0.4, 0.16, 0.175, -0.19, 0.19, shade(c, 0.6));
  const cloth = new PlaneGeometry(0.76, 0.36, 26, 14).rotateX(-Math.PI / 2), p = cloth.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.225 + 0.035 * Math.sin(x * 14 + z * 9) * Math.sin(z * 17 - x * 5) + 0.05 * Math.exp(-((x + 0.24) ** 2) * 60)); }
  cloth.computeVertexNormals();
  k.add('linen', cloth, SHEET);
}

/** Dézsa és vödör. */
function tub(k: LoftKit): void {
  k.at(C.tub);
  k.lathe('iron', 0, 0, 0, [[0, 0.012], [0.21, 0.012], [0.22, 0], [0.285, 0.27], [0.297, 0.275], [0.29, 0.285], [0.275, 0.27], [0.212, 0.022], [0, 0.022]], 0xd2d6d8, 28);
  for (const y of [0.09, 0.19]) k.add('iron', new TorusGeometry(0.225 + y * 0.22, 0.006, 5, 28).rotateX(Math.PI / 2).translate(0, y, 0), 0xb8bcbe);
  k.lathe('iron', 0.06, 0.03, 0.03, [[0, 0.01], [0.1, 0.01], [0.135, 0.24], [0.142, 0.244], [0.13, 0.24], [0.095, 0.02], [0, 0.02]], 0xa7b4b0, 22);
  k.add('iron', new TorusGeometry(0.137, 0.004, 5, 20, Math.PI).rotateX(-0.9).translate(0.06, 0.262, 0.03), IRON);
}

/** Maradék deszkák és lécek az eresz alatt, egymásra dobálva. */
function boardPile(k: LoftKit): void {
  k.at(C.boards);
  for (let i = 0; i < 11; i++) {
    const y = 0.02 + Math.floor(i / 3) * 0.034, z = -0.22 + (i % 3) * 0.2 + (k.rnd() - 0.5) * 0.06, long = 1.5 + k.rnd() * 1.2, x = (k.rnd() - 0.5) * 0.5, skew = (k.rnd() - 0.5) * 0.12;
    k.bar('timber', [x - long / 2, y, z - skew], [x + long / 2, y, z + skew], 0.13 + k.rnd() * 0.05, 0.026, shade(0xd0b496, 0.6 + k.rnd() * 0.45));
  }
}

/** Kiszerelt ablakszárny, vakfoltos üveggel, az ereszhez támasztva. */
function sash(k: LoftKit): void {
  k.at(C.sash, -24);
  const [w, h, t] = [0.62, 0.74, 0.05];
  for (const s of [-1, 1]) { k.box('timber', s * (w / 2 - t / 2) - t / 2, s * (w / 2 - t / 2) + t / 2, 0, h, 0, 0.035, 0xd8d0c0); k.box('timber', -w / 2, w / 2, s < 0 ? 0 : h - t, s < 0 ? t : h, 0.001, 0.034, 0xd8d0c0); }
  k.box('timber', -0.012, 0.012, t, h - t, 0.004, 0.03, 0xccc4b4);
  k.box('timber', -w / 2 + t, w / 2 - t, h * 0.5 - 0.012, h * 0.5 + 0.012, 0.004, 0.03, 0xccc4b4);
  k.box('gloss', -w / 2 + t, w / 2 - t, t, h - t, 0.014, 0.018, 0x1c2423);
}

/** Alacsony polc üvegekkel, dobozokkal, tekerccsel. */
function shelf(k: LoftKit): void {
  k.at(C.shelf);
  const [w, h, d] = [1.1, 1.0, 0.3], c = 0xb89a7c, glass = [0x3f5148, 0x57462c, 0x5c6a68, 0x2f3b30];
  for (const s of [-1, 1]) k.box('timber', s * (w / 2) - 0.014, s * (w / 2) + 0.014, 0, h, 0, d, c);
  for (let i = 0; i < 3; i++) {
    const y = 0.08 + i * 0.34;
    k.box('timber', -w / 2, w / 2, y, y + 0.022, 0.005, d, shade(c, 0.8 + i * 0.1));
    for (let x = -w / 2 + 0.09; x < w / 2 - 0.08;) {
      const pick = k.rnd(), z = 0.12 + k.rnd() * 0.07;
      if (pick < 0.55) { const tall = 0.13 + k.rnd() * 0.12; jar(k, x, y + 0.022, z, tall, glass[Math.floor(k.rnd() * 4)]!); x += 0.1 + k.rnd() * 0.04; }
      else if (pick < 0.75) { k.tube('iron', x, y + 0.022, z, 0.05, 0.05, 0.12 + k.rnd() * 0.06, [0xb06048, 0x8f9a88, 0xc0a860][Math.floor(k.rnd() * 3)]); x += 0.13; }
      else if (pick < 0.92) { bundle(k, x + 0.06, y + 0.022, 0.15, 3 + Math.floor(k.rnd() * 5), 0.17, 0.2); x += 0.23; }
      else x += 0.12;
    }
  }
}

/** Fasílécek és seprű az oszlopnak támasztva. */
function skis(k: LoftKit): void {
  k.at(C.skis);
  for (const [x, tone] of [[0, 0xc8a078], [0.11, 0xb89068]] as const) {
    k.bar('timber', [x, 0.01, -0.3], [x - 0.05, 1.26, -0.02], 0.075, 0.013, tone);
    k.bar('timber', [x - 0.05, 1.25, -0.022], [x - 0.056, 1.36, -0.05], 0.066, 0.011, tone);
    k.box('iron', x - 0.05, x + 0.03, 0.55, 0.6, -0.2, -0.165, IRON);
  }
  k.bar('timber', [0.34, 0.24, -0.24], [0.26, 1.3, 0.02], 0.024, 0.024, 0xc2a888);
  for (let i = 0; i < 46; i++) { const a = k.rnd() * 6.28, r = 0.03 + k.rnd() * 0.07; k.bar('timber', [0.34 + Math.cos(a) * 0.014, 0.3, -0.23 + Math.sin(a) * 0.014], [0.35 + Math.cos(a) * r, k.rnd() * 0.03, -0.29 + Math.sin(a) * r * 0.7], 0.004, 0.004, shade(0xd8b878, 0.6 + k.rnd() * 0.5)); }
}

/** Kötélcsomó az oszlop szögén. */
function rope(k: LoftKit): void {
  k.at(C.rope);
  for (let i = 0; i < 7; i++) k.add('linen', new TorusGeometry(0.115 + k.rnd() * 0.022, 0.009, 6, 26).scale(1, 1.35, 1).rotateZ(k.rnd() * 0.3).rotateY((k.rnd() - 0.5) * 0.2).translate((k.rnd() - 0.5) * 0.02, 0.92, 0.022 + i * 0.011), shade(0xb49a6c, 0.75 + k.rnd() * 0.35));
  k.bar('iron', [0, 1.085, -0.04], [0, 1.1, 0.11], 0.009, 0.009, IRON);
}

/** Szárított paprika és gyógynövény a torokgerendákon. */
function bunches(k: LoftKit): void {
  const { rafter: r, collar } = A;
  for (const [i, z, kind] of [[3, 5.55, 'pepper'], [5, 3.45, 'herb'], [7, 5.5, 'herb'], [7, 3.55, 'pepper'], [9, 5.4, 'pepper'], [9, 3.5, 'herb']] as const) {
    k.at({ x: 0.48 + i * r.every + r.width * 0.9, y: collar.y, z, yaw: k.rnd() * 360 });
    if (kind === 'pepper') for (let j = 0; j < 20; j++) { const a = j * 2.4, y = -0.05 - j * 0.017; k.bar('leather', [0, y, 0], [Math.cos(a) * 0.05, y - 0.06, Math.sin(a) * 0.05], 0.015, 0.013, shade(0x8f2c1c, 0.5 + k.rnd() * 0.5)); }
    else for (let j = 0; j < 38; j++) { const a = k.rnd() * 6.28, q = 0.03 + k.rnd() * 0.075; k.bar('timber', [Math.cos(a) * 0.01, -0.05, Math.sin(a) * 0.01], [Math.cos(a) * q, -0.26 - k.rnd() * 0.12, Math.sin(a) * q], 0.004 + k.rnd() * 0.009, 0.003, shade(0x8c8860, 0.5 + k.rnd() * 0.6)); }
    k.bar('linen', [0, 0.02, 0], [0, -0.07, 0], 0.012, 0.012, 0x9a8258);
  }
}

export function furnishAttic(k: LoftKit): void {
  k.at(A.chair);
  k.add('linen', drape(0.8, 0.78, chairTop, 1.3), SHEET);
  k.at(A.cabinet);
  k.add('linen', drape(0.9, 0.46, (u, v) => 1.04 - 0.02 * Math.hypot(u, v), 4.1), shade(SHEET, 0.92));
  trunk(k); helmet(k); sled(k); carton(k); crates(k); stand(k);
  barrel(k); cases(k); frames(k); sacks(k); carpets(k); cradle(k); tub(k); boardPile(k); sash(k); shelf(k); skis(k); rope(k); bunches(k);
  k.at(C.papers);
  bundle(k, 0, bundle(k, 0, 0, 0, 9), 0.01, 7, 0.27, 0.22);
}

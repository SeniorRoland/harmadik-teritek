import { type ArtId, DECOR as D, PLACEMENTS as P } from '../../config';
import { type Kit, shade, type Spot } from './Kit';
import { BoxGeometry, type BufferGeometry, CatmullRomCurve3, CylinderGeometry, PlaneGeometry, RingGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';

const OAK = 0xa8794c, WALNUT = 0x7a5233, WHITE = 0xe6e0d0;
const FRAMES = { gold: 0xa5803c, dark: 0x4d3424, light: 0xb08a5c } as const;
const pick = <T>(k: Kit, list: readonly T[]): T => list[Math.floor(k.rnd() * list.length)]!;
const between = (k: Kit, a: number, b: number): number => a + k.rnd() * (b - a);

/** Keretezett kép papírszegéllyel; a festményen nincs szegély. */
export function picture(k: Kit, p: Spot & { art: ArtId; w: number; h: number; frame: keyof typeof FRAMES }): void {
  k.at(p);
  const { width: f, depth: d } = D.frame, mat = p.frame === 'gold' ? 0 : D.frame.mat, w = p.w / 2 + mat, h = p.h / 2 + mat, color = FRAMES[p.frame];
  k.wood({ x0: -w - f, x1: w + f, y0: h, y1: h + f, z0: 0, z1: d }, color);
  k.wood({ x0: -w - f, x1: w + f, y0: -h - f, y1: -h, z0: 0, z1: d }, color);
  for (const e of [-1, 1]) k.wood({ x0: e < 0 ? -w - f : w, x1: e < 0 ? -w : w + f, y0: -h, y1: h, z0: 0, z1: d }, color);
  if (mat) k.box({ x0: -w, x1: w, y0: -h, y1: h, z0: 0.002, z1: 0.008 }, 0xd8d0bc);
  k.add('matte', new PlaneGeometry(p.w, p.h).translate(0, 0, 0.0095), 0xffffff, p.art);
}

/** Szőttes: rúdon lóg, az alján rojtokkal, enyhén hullámosan. */
export function hanging(k: Kit, p: Spot & { art: ArtId; w: number; h: number; fringe: boolean }): void {
  k.at(p);
  const g = new PlaneGeometry(p.w, p.h, 28, 6), a = g.getAttribute('position');
  for (let i = 0; i < a.count; i++) a.setZ(i, 0.014 + 0.005 * Math.sin(a.getX(i) * 11) * (0.5 - a.getY(i) / p.h));
  g.computeVertexNormals();
  k.add('matte', g, 0xffffff, p.art);
  if (!p.fringe) return;
  k.add('matte', new CylinderGeometry(0.011, 0.011, p.w + 0.1, 10).rotateZ(Math.PI / 2).translate(0, p.h / 2, 0.016), WALNUT);
  for (const e of [-1, 1]) k.ball('gloss', e * (p.w / 2 + 0.055), p.h / 2, 0.018, 0.018, 0x8a6a3a);
  const count = Math.round(p.w / 0.022);
  for (let i = 0; i < count; i++) {
    const x = -p.w / 2 + ((i + 0.5) / count) * p.w, long = 0.055 + k.rnd() * 0.012;
    k.box({ x0: x - 0.004, x1: x + 0.004, y0: -p.h / 2 - long, y1: -p.h / 2, z0: 0.01, z1: 0.016 }, i % 2 ? 0xc9b78e : 0xb39c6c);
  }
}

const COVERS = [0x5e1f1c, 0x7a2f22, 0x23392c, 0x2c4a3a, 0x1f2f4a, 0x33496b, 0x6b4a22, 0x8a6a35, 0x3a2a20, 0x54432f, 0x8d8468, 0x2a2a2e, 0x6e2436, 0xa08a5a];

/** Egy sor könyv: különböző vastagság, magasság, itt-ott egy megdőlt vagy fekvő halom. A hátlap a z0. */
export function books(k: Kit, x0: number, x1: number, y: number, z0: number, depth: number, height: number): void {
  let x = x0;
  while (x < x1 - 0.02) {
    if (k.rnd() < 0.05 && x1 - x > 0.26) { stack(k, x + 0.11, y, z0 + 0.1, Math.min(4, Math.floor(height / 0.045))); x += 0.24; continue; }
    if (k.rnd() < 0.05) { x += 0.05; continue; }
    // Sorozatok: néhány egyforma kötet egymás mellett.
    const run = k.rnd() < 0.3 ? 3 + Math.floor(k.rnd() * 4) : 1, color = shade(pick(k, COVERS), between(k, 0.8, 1.35));
    const w = between(k, 0.016, 0.046), h = height * between(k, 0.66, 0.95), d = depth * between(k, 0.72, 0.95), gilt = k.rnd() < 0.55;
    for (let i = 0; i < run && x + w < x1; i++, x += w + 0.001) {
      k.box({ x0: x, x1: x + w, y0: y, y1: y + h, z0, z1: z0 + d }, shade(color, between(k, 0.92, 1.08)));
      k.box({ x0: x + 0.002, x1: x + w - 0.002, y0: y + h, y1: y + h + 0.001, z0, z1: z0 + d - 0.004 }, 0xcfc3a2);
      if (gilt) for (const at of [0.14, 0.8]) k.box({ x0: x + 0.001, x1: x + w - 0.001, y0: y + h * at, y1: y + h * at + 0.005, z0: z0 + d, z1: z0 + d + 0.0008 }, 0xb9974e, 'gloss');
      if (w > 0.026) k.box({ x0: x + 0.004, x1: x + w - 0.004, y0: y + h * 0.56, y1: y + h * 0.72, z0: z0 + d, z1: z0 + d + 0.0006 }, gilt ? 0x2a1c14 : 0xb9ab88);
    }
  }
}

/** Fekvő könyvhalom. */
function stack(k: Kit, x: number, y: number, z: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const w = between(k, 0.085, 0.11), h = between(k, 0.022, 0.036), d = between(k, 0.065, 0.085), color = shade(pick(k, COVERS), 1.1);
    k.box({ x0: x - w, x1: x + w, y0: y, y1: y + h, z0: z - d, z1: z + d }, color);
    k.box({ x0: x - w + 0.004, x1: x + w + 0.0008, y0: y + 0.004, y1: y + h - 0.004, z0: z - d + 0.003, z1: z + d + 0.0008 }, 0xcfc3a2);
    y += h;
  }
}

export function bookcase(k: Kit, p: (typeof D.bookcases)[number]): void {
  k.at(p);
  const { w, h, d, shelves } = p, t = 0.024, x = w / 2, base = 0.09, step = (h - base - t) / shelves;
  k.wood({ x0: -x, x1: x, y0: base, y1: h, z0: 0, z1: 0.008 }, shade(OAK, 0.55));
  for (const e of [-1, 1]) k.wood({ x0: e < 0 ? -x : x - t, x1: e < 0 ? -x + t : x, y0: 0, y1: h, z0: 0, z1: d }, OAK);
  k.wood({ x0: -x + t, x1: x - t, y0: 0, y1: base, z0: 0, z1: d - 0.025 }, shade(OAK, 0.8));
  k.wood({ x0: -x - 0.02, x1: x + 0.02, y0: h, y1: h + 0.028, z0: 0, z1: d + 0.02 }, OAK);
  for (let i = 0; i < shelves; i++) {
    const y = base + i * step;
    k.wood({ x0: -x + t, x1: x - t, y0: y, y1: y + t, z0: 0.008, z1: d - 0.004 }, OAK);
    const from = -x + t + 0.004, to = x - t - 0.004, top = y + t, room = step - t - 0.02;
    // Minden polcon marad hely egy csecsebecsének.
    const gap = 0.16 + k.rnd() * 0.12, left = i % 2 === 0;
    books(k, left ? from : from + gap, left ? to - gap : to, top, 0.012, d - 0.05, room);
    trinket(k, i, (left ? to - gap / 2 : from + gap / 2), top, d * 0.55, room);
  }
}

function trinket(k: Kit, i: number, x: number, y: number, z: number, room: number): void {
  if (i % 4 === 0) { // Porcelánváza.
    const s = Math.min(1, room / 0.24);
    k.lathe('gloss', x, y, z, [[0, 0], [0.032, 0], [0.05, 0.05], [0.052, 0.09], [0.025, 0.15], [0.022, 0.17], [0.032, 0.19]].map(([r, h]) => [r! * s, h! * s] as const), 0x5f7f99);
  } else if (i % 4 === 1) { // Bányászlámpa.
    k.tube('gloss', x, y, z, 0.038, 0.036, 0.05, 0x9a7a3a);
    k.tube('gloss', x, y + 0.05, z, 0.026, 0.026, 0.06, 0xcfc8b0);
    k.tube('gloss', x, y + 0.11, z, 0.036, 0.022, 0.05, 0x9a7a3a);
    k.add('gloss', new TorusGeometry(0.02, 0.003, 6, 14).translate(x, y + 0.178, z), 0x6f5a30);
  } else if (i % 4 === 2) { // Fadoboz.
    k.wood({ x0: x - 0.065, x1: x + 0.065, y0: y, y1: y + 0.07, z0: z - 0.05, z1: z + 0.05 }, 0x9a6236);
    k.wood({ x0: x - 0.07, x1: x + 0.07, y0: y + 0.07, y1: y + 0.085, z0: z - 0.055, z1: z + 0.055 }, 0x7a4a28);
  } else { // Kis csupor.
    k.lathe('gloss', x, y, z, [[0, 0], [0.035, 0], [0.045, 0.04], [0.034, 0.08], [0.038, 0.095]], 0x7d3f22);
  }
}

/** Zománcos vagy festett tányér, állítva vagy fektetve. */
function plate(k: Kit, x: number, y: number, z: number, r: number, color: number, lean: number): void {
  const disc = (from: number, to: number, height: number) => new CylinderGeometry(to, from, height, 26).translate(0, height / 2, 0).rotateX(lean);
  k.add('gloss', disc(r * 0.6, r, 0.014).translate(x, y, z), WHITE);
  if (lean === 0) return;
  const n = [Math.sin(lean), Math.cos(lean)] as const, ring = (rr: number, tube: number, c: number, lift: number) =>
    k.add('gloss', new TorusGeometry(rr, tube, 5, 26).rotateX(-Math.PI / 2 + lean + Math.PI).translate(x, y + n[1] * lift, z + n[0] * lift), c);
  ring(r * 0.93, 0.0035, color, 0.013);
  // Festett virág: szirmok és levelek.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.add('gloss', new CylinderGeometry(r * 0.16, r * 0.16, 0.002, 8).translate(Math.cos(a) * r * 0.27, 0.0155, Math.sin(a) * r * 0.27).rotateX(lean).translate(x, y, z), i % 3 === 0 ? 0x3c6b3a : color);
  }
  k.add('gloss', new CylinderGeometry(r * 0.12, r * 0.12, 0.003, 8).translate(0, 0.0165, 0).rotateX(lean).translate(x, y, z), 0xd2a53a);
}

function mug(k: Kit, x: number, y: number, z: number, color: number): void {
  k.lathe('gloss', x, y, z, [[0, 0], [0.032, 0], [0.037, 0.02], [0.036, 0.08], [0.032, 0.08], [0.03, 0.012]], color, 16);
  k.add('gloss', new TorusGeometry(0.022, 0.005, 6, 12, Math.PI).rotateZ(-Math.PI / 2).translate(x + 0.035, y + 0.042, z), color);
}

/** Falipolc: felül támasztott tányérok, középen bögrék és csuprok, alul akasztott bögrék. */
export function plateRack(k: Kit, p: (typeof D.plateRacks)[number], second: boolean): void {
  k.at(p);
  const { w, h, d } = p, x = w / 2, t = 0.02, color = 0x9b7048;
  k.wood({ x0: -x, x1: x, y0: 0, y1: h, z0: 0, z1: 0.01 }, shade(color, 0.7));
  for (const e of [-1, 1]) k.wood({ x0: e < 0 ? -x : x - t, x1: e < 0 ? -x + t : x, y0: 0, y1: h, z0: 0, z1: d }, color);
  k.wood({ x0: -x - 0.02, x1: x + 0.02, y0: h, y1: h + 0.022, z0: 0, z1: d + 0.02 }, color);
  const low = 0.08, high = 0.33;
  for (const y of [low, high]) {
    k.wood({ x0: -x + t, x1: x - t, y0: y, y1: y + t, z0: 0.01, z1: d }, color);
    k.wood({ x0: -x + t, x1: x - t, y0: y + t, y1: y + t + 0.02, z0: d - 0.012, z1: d }, shade(color, 1.15));
  }
  const tone = second ? 0x2f4f8a : 0x9c2f26, r = 0.115;
  for (let i = 0; i < 4; i++) plate(k, -x + 0.16 + i * ((w - 0.32) / 3), high + t + r * 0.97, 0.045, r, i % 2 ? 0x2f4f8a : tone, 1.36);
  if (second) for (let i = 0; i < 7; i++) jar(k, -x + 0.11 + i * ((w - 0.22) / 6), low + t, 0.08, 0.042, between(k, 0.12, 0.17), pick(k, [0x7a3a1c, 0x5a4a28, 0xa63a1c, 0xc2a35a, 0x3a3020]), 0x8a2f28);
  else {
    for (let i = 0; i < 4; i++) mug(k, -x + 0.12 + i * 0.12, low + t, 0.085, pick(k, [WHITE, 0x7a93a6, 0xb5432f]));
    for (let i = 0; i < 7; i++) plate(k, x - 0.2, low + t + i * 0.011, 0.085, 0.07, WHITE, 0);
    k.lathe('gloss', x - 0.4, low + t, 0.085, [[0, 0], [0.04, 0], [0.055, 0.05], [0.042, 0.12], [0.034, 0.14], [0.045, 0.165]], 0x4f6f8a);
  }
  for (let i = 0; i < 5; i++) {
    const at = -x + 0.17 + i * ((w - 0.34) / 4);
    k.tube('gloss', at, 0.05, d - 0.05, 0.002, 0.002, 0.03, 0x3a3a3a, 6);
    mug(k, at - 0.05, -0.02, d - 0.05, second ? WHITE : pick(k, [0xb5432f, 0x7a93a6, WHITE]));
  }
}

/** Befőttes- vagy fűszeresüveg, vászonnal lekötve. */
function jar(k: Kit, x: number, y: number, z: number, r: number, h: number, content: number, lid: number): void {
  k.lathe('gloss', x, y, z, [[0, 0], [r * 0.95, 0], [r, 0.008], [r, h * 0.74], [r * 0.8, h * 0.84], [r * 0.8, h * 0.9]], content, 16);
  k.lathe('matte', x, y, z, [[r * 1.05, h * 0.8], [r * 0.84, h * 0.86], [r * 0.84, h * 0.97], [0, h]], lid, 16);
}
function can(k: Kit, x: number, y: number, z: number, r: number, h: number, label: number): void {
  k.tube('gloss', x, y, z, r, r, h, 0xa9aaa6, 18);
  k.tube('matte', x, y + h * 0.1, z, r + 0.001, r + 0.001, h * 0.8, label, 18);
  k.tube('matte', x, y + h * 0.42, z, r + 0.0016, r + 0.0016, h * 0.24, 0xd9cfb2, 18);
  for (const e of [0.03, 0.93]) k.tube('gloss', x, y + h * e, z, r + 0.002, r + 0.002, h * 0.04, 0xbcbdb8, 18);
}
/** Papírzacskó: hajtott tetejű, a színes csík mutatja, mi van benne. */
function bag(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, stripe: number): void {
  const g = new BoxGeometry(w, h, d, 3, 4, 2), a = g.getAttribute('position');
  for (let i = 0; i < a.count; i++) {
    const up = a.getY(i) / h + 0.5, bulge = 1 + 0.07 * Math.sin(up * Math.PI) - 0.75 * Math.max(0, up - 0.8) * 5 * 0.5;
    a.setZ(i, a.getZ(i) * bulge);
    a.setX(i, a.getX(i) * (1 + 0.03 * Math.sin(up * Math.PI)));
  }
  g.computeVertexNormals();
  k.add('matte', g.translate(x, y + h / 2, z), 0xd9d0ba);
  k.box({ x0: x - w * 0.515, x1: x + w * 0.515, y0: y + h * 0.3, y1: y + h * 0.56, z0: z - d * 0.54, z1: z + d * 0.545 }, stripe);
  k.box({ x0: x - w / 2, x1: x + w / 2, y0: y + h, y1: y + h + 0.012, z0: z - d * 0.2, z1: z + d * 0.2 }, 0xc4b997);
}
/** Száraztészta papírszalaggal átkötött kötegben. */
function pasta(k: Kit, x: number, y: number, z: number): void {
  for (let i = 0; i < 19; i++) {
    const ring = i === 0 ? 0 : i < 7 ? 1 : 2, a = ring === 0 ? 0 : (i / (ring * 6)) * Math.PI * 2;
    k.add('matte', new CylinderGeometry(0.0055, 0.0055, 0.23 + k.rnd() * 0.012, 5).rotateX(Math.PI / 2).translate(x + Math.cos(a) * ring * 0.0115, y + 0.03 + Math.sin(a) * ring * 0.0115, z), shade(0xd9ab4a, between(k, 0.85, 1.1)));
  }
  k.add('matte', new CylinderGeometry(0.031, 0.031, 0.07, 14, 1, true).rotateX(Math.PI / 2).translate(x, y + 0.03, z), 0x3d5c86);
}
const loaf = (k: Kit, x: number, y: number, z: number, s: number) => { k.ball('matte', x, y + 0.055 * s, z, 0.11 * s, 0x8a5326, 0.62); for (let i = -1; i < 2; i++) k.add('matte', new BoxGeometry(0.012, 0.006, 0.12 * s).rotateY(0.5).translate(x + i * 0.05 * s, y + (0.121 - Math.abs(i) * 0.008) * s, z), 0xcaa06a); };
const vegetable = (k: Kit, x: number, y: number, z: number, onion: boolean) => k.ball(onion ? 'gloss' : 'matte', x, y, z, between(k, 0.03, 0.042), shade(onion ? 0x9a5a24 : 0x8a6a42, between(k, 0.8, 1.2)), onion ? 0.9 : 0.75);

/** A kamrapolc: konzerv, liszt, cukor, tészta, befőtt, olaj, burgonya. */
export function pantryGoods(k: Kit): void {
  const s = D.pantryShelf, x = s.w / 2, mid = s.d * 0.56;
  k.at(s);
  const [b0, b1, b2, b3, b4, b5, top] = s.boards, y = (v: number) => v + 0.002;
  for (let i = 0; i < 9; i++) vegetable(k, -x + 0.08 + (i % 5) * 0.075, y(b0) + 0.03 + (i > 4 ? 0.05 : 0), mid + (i % 2 ? 0.03 : -0.03), true);
  for (let i = 0; i < 2; i++) { // Zománcos fazekak.
    const at = 0.12 + i * 0.27, c = i ? 0x3d5c86 : 0x9c2f26;
    k.lathe('gloss', at, y(b0), mid, [[0, 0], [0.1, 0], [0.11, 0.015], [0.11, 0.13], [0.116, 0.134], [0.09, 0.152], [0.012, 0.16], [0.018, 0.178], [0, 0.184]], c, 22);
  }
  for (let i = 0; i < 5; i++) can(k, -x + 0.09 + i * 0.125, y(b1), mid, 0.052, 0.13, [0x9c2f26, 0x9c2f26, 0x3c6b3a, 0xb8862f, 0x3d5c86][i]!);
  for (let i = 0; i < 3; i++) k.lathe('gloss', x - 0.29 + i * 0.11, y(b1), mid, [[0, 0], [0.034, 0], [0.036, 0.13], [0.013, 0.175], [0.013, 0.205], [0, 0.206]], [0xb8902a, 0xb8902a, 0x5a2320][i]!, 14);
  for (let i = 0; i < 9; i++) jar(k, -x + 0.07 + i * 0.115, y(b2), mid + (i % 2 ? 0.02 : -0.02), 0.048, between(k, 0.15, 0.185), [0x8a1f1c, 0xc27a24, 0x5f7434, 0x8a1f1c, 0x4a1a2c, 0xc27a24, 0x5f7434, 0xb39a58, 0x8a1f1c][i]!, [0xb9433a, 0xd8d0bc, 0x4a6a92][i % 3]!);
  for (let i = 0; i < 7; i++) pasta(k, -x + 0.07 + (i % 4) * 0.075 + (i > 3 ? 0.037 : 0), y(b3) + (i > 3 ? 0.052 : 0), mid);
  for (let i = 0; i < 4; i++) can(k, 0.03 + i * 0.14, y(b3), mid, 0.055, i % 2 ? 0.085 : 0.15, [0xb8862f, 0x9c2f26, 0x3c6b3a, 0x3d5c86][i]!);
  for (let i = 0; i < 8; i++) can(k, -x + 0.08 + i * 0.128, y(b4), mid - 0.03 + (i % 3) * 0.03, 0.046, 0.115, [0x9c2f26, 0x3d5c86, 0x3c6b3a, 0xb8862f][(i * 3) % 4]!);
  for (let i = 0; i < 3; i++) can(k, -x + 0.2 + i * 0.128, y(b4) + 0.116, mid, 0.036, 0.07, [0x3c6b3a, 0x9c2f26, 0xb8862f][i]!);
  for (let i = 0; i < 8; i++) bag(k, -x + 0.08 + i * 0.129, y(b5), mid, 0.105, i < 4 ? 0.19 : 0.165, 0.075, i < 4 ? 0x3d5c86 : i < 7 ? 0xb5432f : 0x3c6b3a);
  // Legfelül kosár és demizson.
  k.lathe('matte', -0.28, top, mid, [[0, 0.005], [0.13, 0], [0.165, 0.12], [0.175, 0.125], [0.155, 0.12], [0.125, 0.02]], 0x9a7440, 20);
  for (let i = 1; i < 5; i++) k.add('matte', new TorusGeometry(0.131 + i * 0.0078, 0.006, 5, 24).rotateX(Math.PI / 2).translate(-0.28, top + i * 0.024, mid), i % 2 ? 0x7a5830 : 0xb08a50);
  k.lathe('gloss', 0.26, top, mid, [[0, 0], [0.11, 0], [0.13, 0.06], [0.125, 0.15], [0.04, 0.23], [0.026, 0.25], [0.026, 0.3], [0, 0.3]], 0x2c4030, 20);
}

/** Régi kulcs: karika, szár, toll. A karikája felső éle a (x, y) szögön lóg. */
function key(k: Kit, x: number, y: number, z: number, s: number, tilt: number, color: number): void {
  const put = (g: BufferGeometry) => k.add('gloss', g.rotateZ(tilt).translate(x, y, z), color), r = 0.0125 * s, end = -r * 2 - 0.048 * s;
  put(new TorusGeometry(r, 0.0022 * s, 4, 10).translate(0, -r, 0));
  put(new CylinderGeometry(0.0026 * s, 0.0026 * s, 0.048 * s, 6).translate(0, -r * 2 - 0.024 * s, 0));
  put(new CylinderGeometry(0.0042 * s, 0.0042 * s, 0.004 * s, 6).translate(0, -r * 2 - 0.004 * s, 0));
  put(new BoxGeometry(0.013 * s, 0.006 * s, 0.0025 * s).translate(0.0075 * s, end + 0.004 * s, 0));
  put(new BoxGeometry(0.009 * s, 0.005 * s, 0.0025 * s).translate(0.0055 * s, end + 0.012 * s, 0));
}

/** Fali kulcstartó: sötét deszka szögekkel és kulcsokkal. Az üres szög alatt a fa világosabb maradt: ott lógott a pincekulcs. */
export function keyRack(k: Kit): void {
  const { w, h, nails, step, empty } = D.keyRack, front = 0.018, hang = h / 2 - 0.045;
  const knob = (x: number, y: number, z: number, r: number) => k.add('gloss', new CylinderGeometry(r, r, 0.004, 6).rotateX(Math.PI / 2).translate(x, y, z), 0x3a342e);
  k.at(D.keyRack);
  k.wood({ x0: -w / 2, x1: w / 2, y0: -h / 2, y1: h / 2, z0: 0, z1: front }, 0x6e4a30);
  k.wood({ x0: -w / 2 - 0.01, x1: w / 2 + 0.01, y0: h / 2, y1: h / 2 + 0.014, z0: 0, z1: front + 0.018 }, WALNUT);
  k.wood({ x0: -w / 2 - 0.005, x1: w / 2 + 0.005, y0: -h / 2 - 0.009, y1: -h / 2, z0: 0, z1: front + 0.006 }, WALNUT);
  for (const e of [-1, 1]) knob(e * (w / 2 - 0.018), 0, front, 0.0055);
  for (let i = 0; i < nails; i++) {
    const x = (i - (nails - 1) / 2) * step;
    // Ferdén felfelé vert kovácsolt szög.
    k.add('gloss', new CylinderGeometry(0.0022, 0.0026, 0.026, 5).rotateX(Math.PI / 2 - 0.35).translate(x, hang + 0.004, front + 0.011), 0x3a342e);
    knob(x, hang + 0.009, front + 0.023, 0.0045);
    if (i !== empty) { key(k, x, hang + 0.004, front + 0.008, [1, 0.8, 1, 1.15, 0.7][i % 5]!, (k.rnd() - 0.5) * 0.16, [0x5a5048, 0x9a7a3c, 0, 0x4a423a, 0x8a6a34][i % 5]!); continue; }
    const pale = 0x8c6443, z = front + 0.0004, s = 1.5, r = 0.0125 * s;
    k.add('matte', new RingGeometry(r * 0.72, r * 1.2, 16).translate(x, hang - r, z), pale);
    k.add('matte', new PlaneGeometry(0.0062 * s, 0.05 * s).translate(x, hang - r * 2 - 0.024 * s, z), pale);
    k.add('matte', new PlaneGeometry(0.014 * s, 0.013 * s).translate(x + 0.007 * s, hang - r * 2 - 0.041 * s, z), pale);
  }
}

/** Zsineg két pont között. */
const string = (k: Kit, x: number, y0: number, y1: number, z: number) => k.tube('matte', x, y0, z, 0.0022, 0.0022, y1 - y0, 0xc2b28a, 5);

/** Rúdon lógó füstölt kolbász, sonka, szalonna, meg egy fonat fokhagyma. */
export function smokedMeat(k: Kit): void {
  const { w, out } = D.smokedRod;
  k.at(D.smokedRod);
  k.add('matte', new CylinderGeometry(0.016, 0.016, w, 10).rotateZ(Math.PI / 2).translate(0, 0, out), 0x7a5a38);
  for (const e of [-1, 1]) k.wood({ x0: e * (w / 2 - 0.05) - 0.015, x1: e * (w / 2 - 0.05) + 0.015, y0: -0.05, y1: 0.02, z0: 0, z1: out + 0.02 }, WALNUT);
  // Kolbászpárok: a rúdon átvetett, két végén lelógó szálak.
  for (let i = 0; i < 7; i++) {
    const x = -0.82 + i * 0.105, long = between(k, 0.34, 0.46), color = shade(0x5e2a1a, between(k, 0.75, 1.15));
    for (const e of [-1, 1]) {
      const curve = new CatmullRomCurve3([
        new Vector3(x, 0.02, out), new Vector3(x + 0.006 * e, 0, out + 0.034 * e), new Vector3(x + 0.012, -long * 0.4, out + 0.05 * e), new Vector3(x - 0.004, -long * 0.75, out + 0.046 * e), new Vector3(x + between(k, -0.02, 0.02), -long, out + 0.02 * e),
      ]);
      k.add('gloss', new TubeGeometry(curve, 14, 0.0155, 8), color);
      const end = curve.getPoint(1);
      k.ball('gloss', end.x, end.y, end.z, 0.0152, color);
      k.tube('matte', end.x, end.y - 0.03, end.z, 0.001, 0.003, 0.018, 0xc2b28a, 5);
    }
  }
  // Két sonka hálóban.
  for (const [x, s] of [[0.12, 1], [0.42, 0.86]] as const) {
    const y = -0.52 * s;
    string(k, x, y + 0.38 * s, 0, out);
    k.lathe('gloss', x, y, out, [[0, 0], [0.05, 0.004], [0.095, 0.05], [0.108, 0.12], [0.092, 0.2], [0.055, 0.28], [0.028, 0.33], [0.026, 0.37], [0.018, 0.385], [0, 0.386]].map(([r, h]) => [r! * s, h! * s] as const), 0x6b3a20, 20);
    k.lathe('gloss', x, y, out, [[0.0, -0.003], [0.052, 0.001], [0.07, 0.02]].map(([r, h]) => [r! * s, h! * s] as const), 0xc9a27a, 20);
    for (const [h, r] of [[0.06, 0.099], [0.12, 0.109], [0.18, 0.098], [0.24, 0.075], [0.3, 0.045]] as const) k.add('matte', new TorusGeometry(r * s, 0.0022, 4, 22).rotateX(Math.PI / 2).translate(x, y + h * s, out), 0xd6c69c);
  }
  // Paprikás szalonna.
  string(k, 0.64, -0.12, 0, out);
  k.box({ x0: 0.56, x1: 0.72, y0: -0.4, y1: -0.12, z0: out - 0.024, z1: out + 0.018 }, 0xcdb497, 'gloss');
  k.box({ x0: 0.558, x1: 0.722, y0: -0.402, y1: -0.118, z0: out + 0.018, z1: out + 0.026 }, 0x7d2c16);
  braid(k, 0.83, -0.02, out, 11, (x, y, z) => { k.ball('matte', x, y, z, 0.027, 0xd9cfbd, 0.85); }, 0.03);
}

/** Fonat: két oldalt váltakozva kötött termések. */
function braid(k: Kit, x: number, y: number, z: number, count: number, fruit: (x: number, y: number, z: number, side: number) => void, step: number): void {
  k.tube('matte', x, y - count * step - 0.02, z, 0.009, 0.006, count * step + 0.04, 0xb09a5e, 7);
  for (let i = 0; i < count; i++) { const e = i % 2 ? 1 : -1; fruit(x + e * 0.024, y - 0.02 - i * step, z + 0.014, e); }
}
/** Paprikafüzér a konyhafalon, mellette fokhagyma. */
export function paprika(k: Kit): void {
  k.at(D.paprika);
  k.ball('gloss', 0, 0.01, 0.01, 0.01, 0x3a3a3a);
  k.tube('matte', 0, -0.62, 0.035, 0.003, 0.003, 0.62, 0xb09a5e, 6);
  for (let i = 0; i < 44; i++) {
    const a = i * 2.4, y = -0.03 - i * 0.0132, long = between(k, 0.08, 0.11);
    k.add('gloss', new CylinderGeometry(0.0125, 0.002, long, 7).translate(0, -long / 2, 0).rotateZ(0.75).rotateY(a).scale(1, 1, 0.75).translate(0, y, 0.055), shade(0x8f1710, between(k, 0.7, 1.35)));
  }
}

/** Két láda a kamra padlóján, burgonyával és almával, meg egy zsák. */
export function crates(k: Kit): void {
  const c = D.crates;
  k.at(c);
  for (const [x0, x1, fruit] of [[-c.w / 2, -0.22, 0], [-0.18, 0.36, 1]] as const) {
    for (let i = 0; i < 3; i++) {
      const y0 = 0.02 + i * 0.1, y1 = y0 + 0.08;
      for (const z of [0.01, c.d - 0.022]) k.wood({ x0, x1, y0, y1, z0: z, z1: z + 0.012 }, 0xa88a5e);
      for (const x of [x0, x1 - 0.012]) k.wood({ x0: x, x1: x + 0.012, y0, y1, z0: 0.022, z1: c.d - 0.022 }, 0xa88a5e);
    }
    k.box({ x0: x0 + 0.012, x1: x1 - 0.012, y0: 0.02, y1: 0.22, z0: 0.022, z1: c.d - 0.022 }, 0x3a2a1c);
    for (let i = 0; i < 40; i++) {
      const x = x0 + 0.05 + (i % 8) * ((x1 - x0 - 0.1) / 7), z = 0.06 + Math.floor(i / 8) * 0.083;
      if (fruit) k.ball('gloss', x, 0.25 + k.rnd() * 0.02, z, between(k, 0.032, 0.038), shade(pick(k, [0x9c2a1c, 0xa8742a, 0x8a1f1c]), between(k, 0.9, 1.15)), 0.88);
      else vegetable(k, x, 0.25 + k.rnd() * 0.02, z, false);
    }
  }
  k.lathe('matte', 0.56, 0, 0.23, [[0, 0], [0.13, 0], [0.165, 0.05], [0.17, 0.2], [0.14, 0.3], [0.07, 0.34], [0.09, 0.355], [0.06, 0.36], [0, 0.35]], 0x9a8258, 18);
  k.add('matte', new TorusGeometry(0.074, 0.007, 6, 16).rotateX(Math.PI / 2).translate(0.56, 0.335, 0.23), 0x5a4426);
}

/** Kis fali asztal: kockás terítő, dió- és almástál, üres süteményestál. */
export function kitchenTable(k: Kit): void {
  const { w, h, d } = D.table, x = w / 2;
  k.at(D.table);
  k.wood({ x0: -x, x1: x, y0: h - 0.03, y1: h, z0: 0, z1: d }, OAK);
  k.wood({ x0: -x + 0.05, x1: x - 0.05, y0: h - 0.11, y1: h - 0.03, z0: 0.04, z1: d - 0.05 }, shade(OAK, 0.85));
  for (const e of [-1, 1]) for (const z of [0.05, d - 0.09]) k.wood({ x0: e * (x - 0.07) - 0.022, x1: e * (x - 0.07) + 0.022, y0: 0, y1: h - 0.03, z0: z, z1: z + 0.044 }, OAK);
  k.box({ x0: -0.32, x1: 0.32, y0: h, y1: h + 0.003, z0: 0.06, z1: d - 0.06 }, 0xb9b09a);
  for (let i = 0; i < 9; i++) k.box({ x0: -0.3 + i * 0.072, x1: -0.276 + i * 0.072, y0: h + 0.003, y1: h + 0.0036, z0: 0.06, z1: d - 0.06 }, 0x9c3a30);
  for (let i = 0; i < 5; i++) k.box({ x0: -0.32, x1: 0.32, y0: h + 0.0036, y1: h + 0.0042, z0: 0.09 + i * 0.075, z1: 0.114 + i * 0.075 }, 0x9c3a30);
  const y = h + 0.004;
  bowl(k, -0.17, y, 0.24, 0.12, 0x4f6f8a);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i < 6 ? 0.062 : 0.025; k.ball('gloss', -0.17 + Math.cos(a) * r, y + (i < 6 ? 0.065 : 0.105), 0.24 + Math.sin(a) * r, 0.034, i % 3 ? 0x9c2a1c : 0xb08a2a, 0.9); }
  // Üres süteményestál, morzsákkal: a bejgli hiánya itt nézhető meg.
  const { radius: r } = D.cakePlate, { x: px, z: pz } = P.cakePlate, cx = D.table.x - px, cz = D.table.z - pz;
  k.lathe('gloss', cx, y, cz, [[0, 0.004], [r * 0.55, 0.004], [r * 0.6, 0], [r * 0.66, 0.004], [r * 0.95, 0.016], [r, 0.019], [r * 0.985, 0.021], [r * 0.66, 0.009], [0, 0.0075]], 0xd6d0c0, 36);
  k.add('gloss', new TorusGeometry(r * 0.93, 0.0016, 4, 40).rotateX(Math.PI / 2).translate(cx, y + 0.0172, cz), 0x2f4f8a);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, q = r * 0.5 * Math.sqrt((i + 1) / 9); k.ball('matte', cx + Math.cos(a) * q, y + 0.0085, cz + Math.sin(a) * q, 0.0016 + (i % 3) * 0.0007, i % 2 ? 0xa9793f : 0x5a3a1e, 0.6); }
}
/** Kis fali polc a telefonnak, két konzollal. */
export function phoneShelf(k: Kit): void {
  const { w, h, d, lip } = D.phoneShelf, x = w / 2;
  k.at(D.phoneShelf);
  k.wood({ x0: -x, x1: x, y0: 0, y1: h, z0: 0, z1: d }, OAK);
  k.wood({ x0: -x, x1: x, y0: -lip, y1: 0, z0: 0, z1: 0.02 }, shade(OAK, 0.85));
  for (const e of [-1, 1]) {
    k.wood({ x0: e * (x - 0.06) - 0.011, x1: e * (x - 0.06) + 0.011, y0: -0.16, y1: 0, z0: 0, z1: 0.022 }, shade(OAK, 0.85));
    k.wood({ x0: e * (x - 0.06) - 0.011, x1: e * (x - 0.06) + 0.011, y0: -0.022, y1: 0, z0: 0.022, z1: d - 0.05 }, shade(OAK, 0.85));
    k.add('matte', new BoxGeometry(0.018, 0.018, 0.22).rotateX(Math.PI / 4).translate(e * (x - 0.06), -0.082, 0.09), shade(OAK, 0.8));
  }
}
const bowl = (k: Kit, x: number, y: number, z: number, r: number, color: number) =>
  k.lathe('gloss', x, y, z, [[0, 0], [r * 0.45, 0], [r * 0.5, 0.01], [r * 0.85, 0.04], [r, 0.07], [r * 0.95, 0.07], [r * 0.8, 0.045], [0, 0.02]], color, 24);

/** Ami a konyhaszekrényen és a tűzhelyen áll. */
export function kitchenTops(k: Kit): void {
  k.at(D.counter);
  k.wood({ x0: -0.42, x1: 0.02, y0: 0, y1: 0.02, z0: 0.12, z1: 0.42 }, 0xb08a5c);
  loaf(k, -0.22, 0.02, 0.27, 1.15);
  k.lathe('gloss', 0.2, 0, 0.26, [[0, 0], [0.06, 0], [0.08, 0.06], [0.07, 0.15], [0.05, 0.2], [0.062, 0.23], [0.056, 0.23], [0.045, 0.2]], 0xd9d3c2, 20);
  k.add('gloss', new TorusGeometry(0.05, 0.007, 7, 14, Math.PI).rotateZ(-Math.PI / 2).translate(0.26, 0.13, 0.26), 0x2f4f8a);
  for (let i = 0; i < 3; i++) k.tube('gloss', 0.38 + i * 0.075, 0, 0.16 + i * 0.05, 0.05 - i * 0.008, 0.05 - i * 0.008, 0.15 - i * 0.03, 0x9c2f26, 18);
  k.at(D.stoveTop);
  k.lathe('gloss', -0.13, 0.012, 0.36, [[0, 0], [0.085, 0], [0.1, 0.03], [0.098, 0.1], [0.07, 0.15], [0.03, 0.165], [0.012, 0.17], [0.018, 0.19], [0, 0.198]], 0x3d5c86, 22);
  k.add('gloss', new CylinderGeometry(0.011, 0.018, 0.12, 9).rotateX(0.85).translate(-0.13, 0.13, 0.485), 0x3d5c86);
  k.add('gloss', new TorusGeometry(0.075, 0.006, 6, 18, Math.PI).rotateY(Math.PI / 2).translate(-0.13, 0.16, 0.36), 0x2a2a2a);
}

/** A kandalló párkánya: réz gyertyatartók, fenyőgallyak helyén régi óraüveg és porcelán. */
export function mantel(k: Kit): void {
  k.at(D.mantel);
  for (const [x, h] of [[-0.56, 0.13], [-0.45, 0.09], [0.54, 0.12]] as const) {
    k.lathe('gloss', x, 0, 0.27, [[0, 0], [0.045, 0], [0.045, 0.008], [0.012, 0.018], [0.009, h * 0.5], [0.015, h * 0.55], [0.009, h * 0.62], [0.02, h * 0.94], [0.02, h]], 0xa07a34, 16);
    k.tube('matte', x, h, 0.27, 0.011, 0.0105, 0.11 - h * 0.3, 0xe0d5b4, 10);
  }
  k.lathe('gloss', 0.4, 0, 0.25, [[0, 0], [0.04, 0], [0.065, 0.06], [0.05, 0.12], [0.022, 0.16], [0.03, 0.18]], 0x7d3f22, 18);
  // Fekvő pipa és gyufásdoboz.
  k.box({ x0: -0.3, x1: -0.245, y0: 0, y1: 0.014, z0: 0.3, z1: 0.335 }, 0x8a5a2a);
  k.tube('gloss', -0.12, 0, 0.3, 0.015, 0.019, 0.04, 0x4a2414, 12);
  k.add('gloss', new CylinderGeometry(0.004, 0.006, 0.11, 7).rotateZ(1.35).translate(-0.065, 0.022, 0.3), 0x1c1614);
}

/** A háló komódja és éjjeliszekrénye: csipketerítő, álló fénykép, ébresztőóra, könyv, szemüveg. */
export function bedroomTops(k: Kit): void {
  k.at(D.dresserTop);
  k.box({ x0: -0.36, x1: 0.36, y0: 0, y1: 0.002, z0: 0.03, z1: 0.27 }, 0xd8d0bc);
  const w = 0.15, h = 0.11, base = 0.012;
  k.wood({ x0: -w / 2 - 0.115, x1: w / 2 - 0.085, y0: base - 0.01, y1: h + base + 0.022, z0: 0.12, z1: 0.135 }, 0x5a3a22);
  k.add('matte', new PlaneGeometry(w, h).translate(-0.1, base + 0.006 + h / 2, 0.1358), 0xffffff, 'family');
  k.lathe('gloss', -0.29, 0.002, 0.16, [[0, 0], [0.03, 0], [0.045, 0.02], [0.03, 0.04], [0, 0.046]], 0x8fa6b5, 16);
  k.at(D.nightstandTop);
  const alarm = { x: 0.11, z: 0.2, r: 0.05 };
  k.add('gloss', new CylinderGeometry(alarm.r, alarm.r, 0.045, 24).rotateX(Math.PI / 2).translate(alarm.x, 0.066, alarm.z), 0x7a2a20);
  k.add('matte', new CylinderGeometry(alarm.r * 0.86, alarm.r * 0.86, 0.002, 24).rotateX(Math.PI / 2).translate(alarm.x, 0.066, alarm.z + 0.0235), 0xe0d8c0);
  for (const [a, l] of [[0.6, 0.022], [-2.3, 0.034]] as const) k.add('matte', new BoxGeometry(0.003, l, 0.001).translate(0, l / 2, 0).rotateZ(a).translate(alarm.x, 0.066, alarm.z + 0.0252), 0x14110f);
  for (const e of [-1, 1]) { k.ball('gloss', alarm.x + e * 0.024, 0.122, alarm.z, 0.018, 0xa07a34, 0.7); k.tube('gloss', alarm.x + e * 0.028, 0, alarm.z, 0.004, 0.005, 0.03, 0xa07a34, 6); }
  k.box({ x0: -0.16, x1: -0.02, y0: 0, y1: 0.026, z0: 0.1, z1: 0.3 }, 0x5e1f1c);
  k.box({ x0: -0.157, x1: -0.018, y0: 0.004, y1: 0.022, z0: 0.103, z1: 0.302 }, 0xcfc3a2);
  for (const e of [-1, 1]) k.add('gloss', new TorusGeometry(0.019, 0.0016, 5, 18).rotateX(Math.PI / 2).translate(-0.09 + e * 0.023, 0.028, 0.2), 0x2a2018);
}

/** Csíkos rongyszőnyeg az előszobában. */
export function runner(k: Kit): void {
  const { x, z, w, d } = D.runner, colors = [0x7a2f26, 0x8d8468, 0x2f4a3a, 0x9a7a3a, 0x2f3f5c, 0x8d8468];
  k.at({ x, z, yaw: 0 });
  let at = -d / 2;
  for (let i = 0; at < d / 2 - 0.001; i++) {
    const to = Math.min(d / 2, at + between(k, 0.03, 0.085));
    k.box({ x0: -w / 2 + k.rnd() * 0.006, x1: w / 2 - k.rnd() * 0.006, y0: 0, y1: 0.01, z0: at, z1: to }, shade(colors[i % colors.length]!, between(k, 0.8, 1.1)));
    at = to;
  }
}

export function bench(k: Kit): void {
  const { w, h, d } = D.bench, x = w / 2;
  k.at(D.bench);
  k.wood({ x0: -x, x1: x, y0: h - 0.03, y1: h, z0: 0, z1: d }, OAK);
  for (const e of [-1, 1]) k.wood({ x0: e * (x - 0.12) - 0.015, x1: e * (x - 0.12) + 0.015, y0: 0, y1: h - 0.03, z0: 0.03, z1: d - 0.03 }, shade(OAK, 0.85));
  k.wood({ x0: -x + 0.13, x1: x - 0.13, y0: h * 0.4, y1: h * 0.4 + 0.06, z0: d / 2 - 0.012, z1: d / 2 + 0.012 }, shade(OAK, 0.85));
}

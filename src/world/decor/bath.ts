import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { BATH_TILES, DECOR as D, DOORS } from '../../config';
import { type Box, roomInterior } from '../layout';
import { type Kit, shade } from './Kit';
import { bathShelfBoards } from './layout';

const PINE = 0x9a7a54, ENAMEL = 0xd9d6c8, COPPER = 0xa8683e, RUST = 0x7a4426;
const TOWELS = [0xb9b39c, 0x7d9087, 0xa8604a, 0xd6cdb6, 0x5f7480, 0xb08d57] as const;

/** Hajtogatott törölköző: három réteg, elöl lekerekített hajtással. */
function folded(k: Kit, x: number, y: number, z: number, w: number, d: number, color: number): number {
  const h = 0.052, r = h / 2;
  k.box({ x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2 - r }, color);
  k.add('matte', new CylinderGeometry(r, r, w, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).translate(x, y + r, z + d / 2 - r), color);
  for (const e of [-0.36, 0.36]) k.box({ x0: x + e * w - 0.006, x1: x + e * w + 0.006, y0: y + 0.002, y1: y + h + 0.0012, z0: z - d / 2, z1: z + d / 2 - r }, shade(color, 0.72));
  return y + h + 0.001;
}

/** Feltekert törölköző, a vége a szoba felé. */
function rolled(k: Kit, x: number, y: number, z: number, r: number, d: number, color: number): void {
  k.add('matte', new CylinderGeometry(r, r, d, 16).rotateX(Math.PI / 2).translate(x, y + r, z), color);
  for (const s of [0.35, 0.68]) k.add('matte', new TorusGeometry(r * s, 0.0025, 4, 16).translate(x, y + r, z + d / 2), shade(color, 0.6));
}

function bottle(k: Kit, x: number, y: number, z: number, r: number, h: number, color: number, cap: number): void {
  k.lathe('gloss', x, y, z, [[0, 0], [r * 0.94, 0], [r, h * 0.04], [r, h * 0.7], [r * 0.45, h * 0.82], [r * 0.45, h * 0.86]], color, 16);
  k.tube('matte', x, y + h * 0.86, z, r * 0.52, r * 0.5, h * 0.14, cap, 12);
  k.tube('matte', x, y + h * 0.2, z, r * 1.012, r * 1.012, h * 0.34, 0xd5cbb0, 16);
}

/** Fonott kosár, az alja `y`-on. */
function basket(k: Kit, x: number, y: number, z: number, r: number, h: number): void {
  k.lathe('matte', x, y, z, [[0, 0.004], [r * 0.86, 0], [r, h], [r * 0.93, h], [r * 0.8, 0.012], [0, 0.012]], 0x8f6a3c, 20);
  const rows = Math.round(h / 0.022);
  for (let i = 0; i <= rows; i++) k.add('matte', new TorusGeometry(r * (0.86 + (0.14 * i) / rows) + 0.002, i === rows ? 0.009 : 0.006, 4, 16).rotateX(Math.PI / 2).translate(x, y + (i / rows) * h, z), i % 2 ? 0x73522c : 0xa5804c);
}

/** Polc az ajtó mögött: törölközők, WC-papír, üvegek, szappan. */
export function bathShelf(k: Kit): void {
  const s = D.bathShelf, { w, h, d, board: t } = s, x = w / 2, mid = d * 0.52;
  k.at(s);
  for (const e of [-1, 1]) for (const z of [0.004, d - 0.038]) k.wood({ x0: e < 0 ? -x : x - 0.034, x1: e < 0 ? -x + 0.034 : x, y0: 0, y1: h, z0: z, z1: z + 0.034 }, PINE);
  const y: number[] = [];
  for (const at of bathShelfBoards()) {
    // Deszkánként egy kis hézaggal.
    for (let b = 0; b < 3; b++) k.wood({ x0: -x - 0.008, x1: x + 0.008, y0: at, y1: at + t, z0: 0.002 + (b * d) / 3, z1: ((b + 1) * d) / 3 - 0.004 }, shade(PINE, 0.92 + 0.08 * b));
    y.push(at + t + 0.001);
  }
  const [y0, y1, y2, y3] = y as [number, number, number, number, number];
  // Alul kosár és a mosópor doboza. A WC-papír külön modell (`propLayout.ts`).
  basket(k, -0.2, y0, mid, 0.13, 0.17);
  k.box({ x0: 0.06, x1: 0.23, y0, y1: y0 + 0.24, z0: mid - 0.045, z1: mid + 0.045 }, 0x3f6286);
  k.box({ x0: 0.059, x1: 0.231, y0: y0 + 0.06, y1: y0 + 0.15, z0: mid - 0.046, z1: mid + 0.046 }, 0xd8cfb4);
  bottle(k, 0.33, y0, mid, 0.043, 0.25, 0x6d7c4a, 0x9c2f26);
  for (let i = 0; i < 2; i++) rolled(k, 0.2 + i * 0.125, y1, mid, 0.058, d - 0.07, TOWELS[i + 1]!);
  rolled(k, 0.262, y1 + 0.1, mid, 0.056, d - 0.07, TOWELS[3]);
  // Két halom hajtogatott törölköző.
  for (const [at, count, from] of [[-0.21, 4, 0], [0.21, 3, 3]] as const) {
    let top = y2;
    for (let i = 0; i < count; i++) top = folded(k, at + (k.rnd() - 0.5) * 0.012, top, mid, 0.36 - i * 0.008, d - 0.05, TOWELS[(from + i) % TOWELS.length]!);
  }
  // Szappantartó, üvegek, fésű, borotvaecset, gumikacsa.
  k.lathe('gloss', -0.33, y3, mid, [[0, 0.004], [0.045, 0], [0.062, 0.016], [0.056, 0.016], [0.04, 0.006], [0, 0.006]], ENAMEL, 18);
  k.add('gloss', new SphereGeometry(0.036, 14, 9).scale(1, 0.42, 0.7).translate(-0.33, y3 + 0.02, mid), 0xb8a878);
  bottle(k, -0.22, y3, mid - 0.04, 0.03, 0.19, 0x4f7d6a, 0xd8d0bc);
  bottle(k, -0.145, y3, mid - 0.02, 0.026, 0.16, 0x8c5a34, 0x2a2420);
  bottle(k, -0.08, y3, mid - 0.05, 0.032, 0.21, 0x6f7f97, 0xb9974e);
  k.lathe('gloss', 0.03, y3, mid, [[0, 0], [0.042, 0], [0.044, 0.09], [0.038, 0.1], [0.04, 0.104], [0.04, 0.12], [0, 0.128]], 0xcfd4cc, 18);
  k.tube('gloss', 0.12, y3, mid + 0.02, 0.013, 0.01, 0.045, 0x3a2418, 12);
  k.tube('matte', 0.12, y3 + 0.045, mid + 0.02, 0.009, 0.017, 0.04, 0xc9bb98, 12);
  const duck = 0xd9a520, dx = 0.28;
  k.add('gloss', new SphereGeometry(0.036, 14, 10).scale(1.25, 0.78, 1).translate(dx, y3 + 0.028, mid), duck);
  k.add('gloss', new SphereGeometry(0.023, 12, 9).translate(dx + 0.022, y3 + 0.067, mid), duck);
  k.add('gloss', new CylinderGeometry(0.003, 0.009, 0.018, 8).rotateZ(-Math.PI / 2).translate(dx + 0.05, y3 + 0.064, mid), 0xb5522a);
  k.add('gloss', new SphereGeometry(0.014, 8, 6).scale(1.2, 0.7, 0.8).translate(dx - 0.044, y3 + 0.043, mid), duck);
  for (const e of [-1, 1]) k.ball('gloss', dx + 0.034, y3 + 0.074, mid + e * 0.014, 0.0035, 0x15110e);
}

/** Villanybojler a mosógép fölött, rézcsövekkel. */
export function boiler(k: Kit): void {
  const { radius: r, h, out } = D.boiler;
  k.at(D.boiler);
  const dome = r * 0.24;
  k.lathe('gloss', 0, 0, out, [[0, 0], [r * 0.6, dome * 0.2], [r * 0.93, dome * 0.65], [r, dome], [r, h - dome], [r * 0.93, h - dome * 0.65], [r * 0.6, h - dome * 0.2], [0, h]], ENAMEL, 32);
  for (const y of [dome + 0.004, h - dome - 0.004]) k.add('matte', new TorusGeometry(r + 0.0005, 0.0035, 5, 36).rotateX(Math.PI / 2).translate(0, y, out), RUST);
  for (const y of [h * 0.26, h * 0.76]) k.box({ x0: -0.12, x1: 0.12, y0: y - 0.02, y1: y + 0.02, z0: 0.002, z1: out - r * 0.7 }, 0x57534a);
  // Hőmérő, kapcsolódoboz, visszacsapó szelep.
  k.add('gloss', new CylinderGeometry(0.036, 0.036, 0.014, 20).rotateX(Math.PI / 2).translate(0, h * 0.34, out + r + 0.004), 0x3a3833);
  k.add('matte', new CylinderGeometry(0.029, 0.029, 0.002, 20).rotateX(Math.PI / 2).translate(0, h * 0.34, out + r + 0.0125), 0xe2dcc8);
  k.add('matte', new BoxGeometry(0.0035, 0.024, 0.001).translate(0, 0.008, 0).rotateZ(-0.7).translate(0, h * 0.34, out + r + 0.0142), 0x9c2f26);
  k.box({ x0: -0.05, x1: 0.05, y0: -0.035, y1: 0.03, z0: out - 0.04, z1: out + 0.05 }, 0x4a4640);
  for (const [x, color] of [[-0.11, COPPER], [0.11, shade(COPPER, 0.85)]] as const) {
    k.tube('gloss', x, -D.boiler.pipe, 0.035, 0.0085, 0.0085, D.boiler.pipe - 0.03, color, 10);
    k.add('gloss', new CylinderGeometry(0.0085, 0.0085, out - 0.035, 10).rotateX(Math.PI / 2).translate(x, -0.03, (out + 0.035) / 2), color);
    k.tube('gloss', x, -0.032, out, 0.0085, 0.0085, 0.06, color, 10);
    k.ball('gloss', x, -0.03, 0.035, 0.013, color);
  }
  k.tube('gloss', 0.11, -0.16, 0.035, 0.018, 0.018, 0.05, 0x8d8a82, 12);
  k.add('gloss', new CylinderGeometry(0.006, 0.006, 0.05, 8).rotateX(Math.PI / 2).translate(0.11, -0.135, 0.07), 0x9c2f26);
}

/** Öntöttvas radiátor, rajta száradó törölközővel. */
export function radiator(k: Kit): void {
  const { w, h, d, foot } = D.radiator, ribs = Math.round(w / 0.062), step = w / ribs, y0 = foot, color = 0xb8b19c;
  k.at(D.radiator);
  for (let i = 0; i < ribs; i++) {
    const x = -w / 2 + (i + 0.5) * step, paint = i % 5 === 3 ? shade(color, 0.86) : color;
    for (const z of [0.045, d - 0.025]) k.tube('gloss', x, y0, z, 0.019, 0.019, h - y0, paint, 8);
    for (const y of [y0 + 0.03, h - 0.03]) k.box({ x0: x - step / 2 + 0.002, x1: x + step / 2 - 0.002, y0: y - 0.03, y1: y + 0.03, z0: 0.03, z1: d - 0.01 }, paint, 'gloss');
  }
  for (const e of [-1, 1]) k.box({ x0: e * (w / 2 - 0.09) - 0.012, x1: e * (w / 2 - 0.09) + 0.012, y0: 0, y1: y0 + 0.01, z0: 0.03, z1: d - 0.01 }, shade(color, 0.7));
  k.tube('gloss', w / 2 + 0.045, 0, 0.06, 0.011, 0.011, h - 0.03, shade(color, 0.9), 10);
  k.tube('matte', w / 2 + 0.045, h - 0.04, 0.06, 0.02, 0.024, 0.05, 0x2f2a26, 12);
  // Törölköző átvetve: elöl hosszabb, mint hátul.
  const x0 = -w * 0.34, x1 = w * 0.06, top = h + 0.004, front = d - 0.004, towel = TOWELS[4];
  k.box({ x0, x1, y0: top, y1: top + 0.012, z0: 0.022, z1: front + 0.012 }, towel);
  k.box({ x0, x1, y0: h - 0.36, y1: top + 0.001, z0: front, z1: front + 0.012 }, towel);
  for (const y of [h - 0.31, h - 0.28]) k.box({ x0, x1, y0: y, y1: y + 0.012, z0: front + 0.0122, z1: front + 0.0132 }, 0xd6cdb6);
}

/** Szennyeskosár, WC-kefe, fogmosópohár, szőnyeg és a csempe zárósora. */
export function bathBits(k: Kit): void {
  const { hamper, brush, cup, mat } = D;
  k.at(hamper);
  basket(k, 0, 0.007, 0, hamper.r, hamper.h);
  k.add('matte', new SphereGeometry(hamper.r * 0.9, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1).translate(0, hamper.h - 0.02, 0), TOWELS[3]);
  k.add('matte', new SphereGeometry(hamper.r * 0.55, 12, 8).scale(1.1, 0.5, 0.8).translate(0.04, hamper.h + 0.045, 0.03), TOWELS[2]);
  k.at(brush);
  k.lathe('gloss', 0, 0, 0, [[0, 0], [0.05, 0], [0.056, 0.02], [0.046, 0.15], [0.05, 0.155], [0.04, 0.155], [0.04, 0.03], [0, 0.03]], ENAMEL, 18);
  k.tube('gloss', 0, 0.06, 0, 0.007, 0.007, 0.34, 0x8a6a48, 8);
  k.ball('gloss', 0, 0.4, 0, 0.012, 0x8a6a48);
  k.at(cup);
  k.lathe('gloss', 0, 0, 0, [[0, 0], [0.03, 0], [0.034, 0.09], [0.031, 0.09], [0.027, 0.006], [0, 0.006]], 0x5f7f86, 18);
  k.add('gloss', new CylinderGeometry(0.0035, 0.0035, 0.17, 7).rotateZ(-0.2).translate(0.008, 0.092, 0), 0x9c2f26);
  k.add('matte', new BoxGeometry(0.01, 0.026, 0.012).rotateZ(-0.2).translate(0.02, 0.166, 0), 0xe0dccb);
  k.at(mat);
  const stripes = 14, long = mat.w / stripes;
  for (let i = 0; i < stripes; i++) k.box({ x0: -mat.w / 2 + i * long, x1: -mat.w / 2 + (i + 1) * long, y0: 0, y1: 0.011 + (i % 2) * 0.0015, z0: -mat.d / 2, z1: mat.d / 2 }, [0x7d9087, 0xc9bfa4, 0x5f7480, 0xc9bfa4][i % 4]!);

  // Zöld mázas zárósor a csempe tetején, az ajtónál megszakítva, és fedlap a válaszfalon.
  k.at({ x: 0, z: 0, yaw: 0 });
  const { height: y0, trim, partition: p } = BATH_TILES, room = roomInterior(BATH_TILES.room), gap = 0.0015, y1 = y0 + trim.height, t = trim.depth;
  const r: Box = { ...room, x0: room.x0 + gap, x1: room.x1 - gap, z0: room.z0 + gap, z1: room.z1 - gap };
  const door = DOORS.find((o) => o.id === 'bath')!, half = door.width / 2 + 0.08;
  const strips: Box[] = [
    { ...r, y0, y1, z1: r.z0 + t }, { ...r, y0, y1, z0: r.z1 - t }, { ...r, y0, y1, x0: r.x1 - t },
    { ...r, y0, y1, x1: r.x0 + t, z1: door.z - half }, { ...r, y0, y1, x1: r.x0 + t, z0: door.z + half },
    { x0: p.x0 - t, x1: r.x1, y0: p.y1, y1: p.y1 + trim.height, z0: p.z0 - t, z1: p.z1 + t },
  ];
  for (const b of strips) k.box(b, trim.color, 'gloss');
}

/** Zsinórok a mennyezetről lógó cserép fölött. */
export function plantCords(k: Kit, p: { x: number; y: number; z: number }, ceiling: number): void {
  k.at({ ...p, yaw: 0 });
  const up = ceiling - p.y - 0.002, foot = 0.1, slant = Math.atan2(foot, up);
  for (let i = 0; i < 3; i++) k.add('matte', new CylinderGeometry(0.0022, 0.0022, Math.hypot(up, foot), 5).rotateX(-slant).translate(0, up / 2, foot / 2).rotateY((i * Math.PI * 2) / 3), 0xb39c6c);
  k.add('matte', new CylinderGeometry(0.1, 0.1, 0.008, 20).translate(0, -0.004, 0), 0x6b4a2c);
}

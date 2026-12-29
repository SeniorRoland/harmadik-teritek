import { BoxGeometry, CatmullRomCurve3, CylinderGeometry, DodecahedronGeometry, Matrix4, PlaneGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { CELLAR as C, TUNNEL as T } from '../config';
import { FLOOR_Y, NICHE, tunnelAt, tunnelFloor } from './cellarPlan';
import { shade } from './decor/Kit';
import { type LoftKit } from './decor/LoftKit';

const IRON = 0x6a625c, RUST = 0x8a5236, OLD = 0xa08a72;
const { hole: H, room: R, pipe: PIPE } = C;

/** Befőttesüveg: benne a gyümölcs, a tetején celofán vagy fémkupak. */
function jar(k: LoftKit, x: number, y: number, z: number, tall: number, fruit: number, metal: boolean): void {
  const r = tall * 0.31;
  k.lathe('gloss', x, y, z, [[0, 0], [r * 0.95, 0], [r, tall * 0.06], [r, tall * 0.7], [r * 0.78, tall * 0.84], [r * 0.8, tall * 0.92]], fruit, 14);
  if (metal) k.tube('iron', x, y + tall * 0.9, z, r * 0.86, r * 0.86, tall * 0.1, 0xb0a48c, 14);
  else { k.lathe('gloss', x, y + tall * 0.86, z, [[r * 1.02, 0], [r * 0.88, tall * 0.05], [r * 0.6, tall * 0.085], [0, tall * 0.09]], 0x8b856f, 14); k.lathe('linen', x, y + tall * 0.86, z, [[r * 0.9, 0], [r * 0.9, tall * 0.03]], 0x9b3a2c, 12); }
}

/** A félrehúzott polc: durva deszka, tele üvegekkel; húzás közben néhány felborult. */
function shelf(k: LoftKit): void {
  const { size: [w, h, d] } = C.shelf, X = w / 2, Z = d / 2, rows = 4, fruits = [0x431512, 0x57300f, 0x2a1016, 0x5e4c22, 0x3a4020, 0x4c1d14];
  k.at({ ...C.shelf, y: FLOOR_Y });
  for (const s of [-1, 1]) k.box('timber', s * X - 0.02, s * X + 0.02, 0, h, -Z, Z, shade(OLD, 0.9 + s * 0.06));
  for (let i = 0; i < 5; i++) k.box('timber', -X, X, 0.05 + (i * (h - 0.05)) / 5, 0.04 + ((i + 1) * (h - 0.05)) / 5, -Z - 0.012, -Z + 0.004, shade(OLD, 0.55 + k.rnd() * 0.3));
  for (let row = 0; row < rows; row++) {
    const y = 0.12 + row * 0.42;
    k.box('timber', -X + 0.02, X - 0.02, y - 0.025, y, -Z, Z, shade(OLD, 0.85 + k.rnd() * 0.2));
    for (let x = -X + 0.09; x < X - 0.07; x += 0.115 + k.rnd() * 0.03) for (const z of [-0.07, 0.07]) {
      if (k.rnd() < (z > 0 ? 0.3 : 0.08)) continue;
      const tall = 0.17 + k.rnd() * 0.09;
      jar(k, x, y, z + k.rnd() * 0.015, Math.min(tall, 0.27), shade(fruits[Math.floor(k.rnd() * fruits.length)]!, 0.7 + k.rnd() * 0.6), k.rnd() < 0.35);
    }
  }
  k.box('timber', -X - 0.02, X + 0.02, h - 0.03, h, -Z - 0.01, Z + 0.01, OLD);
}

/** Léces láda; a tetejéig tele. */
function slatted(k: LoftKit, { x, z, yaw, size: [w, h, d] }: { x: number; z: number; yaw: number; size: readonly [number, number, number] }, tone: number): void {
  const X = w / 2, Z = d / 2, rows = 4, step = h / rows;
  k.at({ x, y: FLOOR_Y, z, yaw });
  for (let i = 0; i < rows; i++) for (const s of [-1, 1]) {
    const y0 = i * step + 0.015, y1 = (i + 1) * step - 0.01;
    k.box('timber', -X, X, y0, y1, s * Z - 0.011, s * Z + 0.011, shade(tone, 0.8 + k.rnd() * 0.3));
    k.box('timber', s * X - 0.011, s * X + 0.011, y0, y1, -Z + 0.012, Z - 0.012, shade(tone, 0.75 + k.rnd() * 0.3));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.box('timber', sx * (X - 0.035) - 0.024, sx * (X - 0.035) + 0.024, 0, h + 0.02, sz * (Z - 0.03) - 0.02, sz * (Z - 0.03) + 0.02, shade(tone, 0.7)); k.nails([sx * (X - 0.035), 0.08, sz * (Z + 0.012)], [sx * (X - 0.035), h - 0.06, sz * (Z + 0.012)], 4, 0.005); }
}

function potatoes(k: LoftKit): void {
  const { size: [w, h, d] } = C.potatoes;
  slatted(k, C.potatoes, 0xb09a80);
  k.box('timber', -w / 2 + 0.02, w / 2 - 0.02, 0.05, h - 0.13, -d / 2 + 0.02, d / 2 - 0.02, 0x2a221a);
  for (let i = 0; i < 120; i++) {
    const r = 0.03 + k.rnd() * 0.016, x = (k.rnd() - 0.5) * (w - 0.12), z = (k.rnd() - 0.5) * (d - 0.12), g = new SphereGeometry(r, 9, 7).scale(1.35, 0.85, 1).rotateY(k.rnd() * 6).rotateZ(k.rnd() - 0.5);
    k.add('rock', g.translate(x, h - 0.12 + k.rnd() * 0.05 + 0.05 * (1 - (2 * x / w) ** 2), z), shade(0xd0a878, 0.7 + k.rnd() * 0.5));
  }
}

function coal(k: LoftKit): void {
  const { size: [w, h, d] } = C.coal;
  slatted(k, C.coal, 0x6e6258);
  k.box('timber', -w / 2 + 0.02, w / 2 - 0.02, 0.05, h - 0.2, -d / 2 + 0.02, d / 2 - 0.02, 0x0c0b0b);
  const lump = (x: number, y: number, z: number, r: number) => k.add('gloss', new DodecahedronGeometry(r, 0).scale(1.2, 0.75 + k.rnd() * 0.3, 0.9).rotateX(k.rnd() * 6).rotateY(k.rnd() * 6).translate(x, y, z), shade(0x17161a, 0.6 + k.rnd() * 0.8));
  for (let i = 0; i < 110; i++) { const x = (k.rnd() - 0.5) * (w - 0.1), z = (k.rnd() - 0.5) * (d - 0.1); lump(x, h - 0.17 + 0.1 * (1 - (2 * x / w) ** 2) + k.rnd() * 0.05, z, 0.034 + k.rnd() * 0.03); }
  for (let i = 0; i < 26; i++) lump((k.rnd() - 0.5) * w * 1.2, 0.015, d / 2 + 0.04 + k.rnd() ** 2 * 0.5, 0.012 + k.rnd() * 0.022);
  // A lapát a láda oldalának támasztva.
  k.bar('timber', [-w / 2 - 0.07, 0.24, 0.16], [-w / 2 - 0.03, 1.22, -0.1], 0.03, 0.03, 0xb09070, 0.002);
  k.add('iron', new BoxGeometry(0.02, 0.28, 0.22).rotateX(-0.26).translate(-w / 2 - 0.075, 0.14, 0.19), IRON);
}

/** Káposztáshordó helyett cserépbödön, rajta deszka és kő. */
function crock(k: LoftKit): void {
  const { radius: r, height: h } = C.crock;
  k.at({ ...C.crock, y: FLOOR_Y, yaw: 20 });
  k.lathe('gloss', 0, 0, 0, [[0, 0], [r * 0.82, 0], [r, h * 0.3], [r, h * 0.7], [r * 0.86, h * 0.92], [r * 0.92, h * 0.96], [r * 0.9, h], [r * 0.8, h]], 0x5a4634, 26);
  k.tube('timber', 0, h - 0.012, 0, r * 0.8, r * 0.8, 0.025, OLD, 20);
  k.ball('rock', 0.02, h + 0.055, 0.01, 0.085, 0xb0aca4, 0.7);
}

/** A kibontott téglák mind a pince felé dőltek: a lyuk két oldalán halomban, a közepén kitaposva. */
function bricks(k: LoftKit): void {
  const [l, b, w] = [0.25, 0.065, 0.12], mid = (H.x0 + H.x1) / 2, turn = new Matrix4();
  k.at({ x: 0, y: FLOOR_Y, z: 0, yaw: 0 });
  for (let i = 0; i < 74; i++) {
    const side = i % 2 ? 1 : -1, near = k.rnd(), x = mid + side * (0.46 + k.rnd() * 0.42), z = R.z1 - 0.1 - near ** 1.6 * 1.05, pile = Math.max(0, 1 - near * 1.5) * Math.max(0, 1 - Math.abs(Math.abs(x - mid) - 0.7) * 2.4);
    if (x < R.x0 + 0.14) continue;
    const broken = k.rnd() < 0.35 ? 0.45 + k.rnd() * 0.3 : 1, y = b / 2 + Math.floor(k.rnd() * pile * 4.2) * (b + 0.006);
    turn.makeRotationY(k.rnd() * 6.3).multiply(new Matrix4().makeRotationZ((k.rnd() - 0.5) * (y > b ? 0.7 : 0.12)));
    k.add('brick', new BoxGeometry(l * broken, b, w).applyMatrix4(turn).translate(x, y, z), shade(0xc8b4a8, 0.7 + k.rnd() * 0.45));
  }
  for (let i = 0; i < 130; i++) { const r = 0.006 + k.rnd() ** 2 * 0.024, z = R.z1 + 0.1 - k.rnd() ** 1.5 * 1.3; k.add('rock', new DodecahedronGeometry(r, 0).rotateX(k.rnd() * 6).translate(mid + (k.rnd() - 0.5) * 1.5, r * 0.5 + (z > R.z1 ? H.sill : 0), z), shade(0xd8c4b4, 0.6 + k.rnd() * 0.5)); }
}

/** Bilincs a falhoz, illetve egy karima. */
const flange = (k: LoftKit, at: Vector3, along: Vector3, r: number, thick: number) => {
  const m = new Matrix4().lookAt(new Vector3(), along, Math.abs(along.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).multiply(new Matrix4().makeRotationX(Math.PI / 2)).setPosition(at);
  k.add('iron', new CylinderGeometry(r, r, thick, 14).applyMatrix4(m), IRON);
};

/** A sűrítettlevegő-cső vége a pincében: karima, elzárócsap, nyitott száj. */
function pipeEnd(k: LoftKit): void {
  const { x, y, z, reach, radius: r } = PIPE;
  k.at({ x, y, z, yaw: 0 });
  k.add('iron', new CylinderGeometry(r, r, reach, 18, 1, true).rotateX(Math.PI / 2).translate(0, 0, -reach / 2), RUST);
  k.add('gloss', new CylinderGeometry(r * 0.8, r * 0.8, 0.01, 18).rotateX(Math.PI / 2).translate(0, 0, -reach + 0.012), 0x020202);
  k.add('iron', new TorusGeometry(r * 0.92, r * 0.16, 8, 20).translate(0, 0, -reach), IRON);
  for (const d of [0.012, reach * 0.42, reach * 0.42 + 0.024]) flange(k, new Vector3(0, 0, -d), new Vector3(0, 0, 1), r * 1.85, 0.018);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.ball('iron', Math.cos(a) * r * 1.45, Math.sin(a) * r * 1.45, -reach * 0.42 - 0.04, 0.009, 0x9a8f84, 1, 6); }
  // A csap teste, szára és kereke.
  const v = -reach * 0.7;
  k.ball('iron', 0, 0, v, r * 1.35, RUST, 1.1, 14);
  k.tube('iron', 0, r, v, r * 0.7, r * 0.5, 0.05, IRON, 12);
  k.tube('iron', 0, r + 0.05, v, 0.008, 0.008, 0.07, 0x9a8f84, 8);
  k.add('iron', new TorusGeometry(0.062, 0.008, 8, 24).rotateX(Math.PI / 2).translate(0, r + 0.115, v), 0x9c3a2a);
  for (let i = 0; i < 2; i++) k.add('iron', new BoxGeometry(0.12, 0.008, 0.012).rotateY((i * Math.PI) / 2 + 0.4).translate(0, r + 0.115, v), 0x9c3a2a);
}

/** Összehajtott pokróc: egymásra hajtott, a hajtásnál gömbölyű rétegek. */
function folded(k: LoftKit, w: number, d: number, y: number, layers: number, color: number): void {
  const t = 0.024;
  for (let i = 0; i < layers; i++) {
    const at = y + i * (t + 0.001), dx = (k.rnd() - 0.5) * 0.012, wide = w - k.rnd() * 0.016, tone = shade(color, 0.85 + k.rnd() * 0.25);
    k.box('linen', dx - wide / 2, dx + wide / 2, at, at + t, -d / 2, d / 2, tone);
    k.add('linen', new CylinderGeometry(t / 2, t / 2, wide, 8).rotateZ(Math.PI / 2).translate(dx, at + t / 2, (i % 2 ? 1 : -1) * (d / 2)), tone);
  }
}

/** Papa sámlija a cső szájánál, rajta pokróc. */
function stool(k: LoftKit): void {
  const { size: [w, h, d] } = C.stool, X = w / 2, Z = d / 2;
  k.at({ ...C.stool, y: FLOOR_Y });
  k.box('timber', -X, X, h - 0.03, h, -Z, Z, OLD);
  for (const x of [-1, 1]) {
    k.bar('timber', [x * (X - 0.02), 0, -Z + 0.01], [x * (X - 0.06), h - 0.03, -Z + 0.045], 0.036, 0.036, shade(OLD, 0.8), 0.0015);
    k.bar('timber', [x * (X - 0.02), 0, Z - 0.01], [x * (X - 0.06), h - 0.03, Z - 0.045], 0.036, 0.036, shade(OLD, 0.85), 0.0015);
    k.box('timber', x * (X - 0.045) - 0.011, x * (X - 0.045) + 0.011, 0.14, 0.17, -Z + 0.03, Z - 0.03, shade(OLD, 0.75));
  }
  folded(k, w * 0.84, d * 0.86, h, 4, 0x7d6a58);
}

/** A pince holmija. */
export function furnishCellar(k: LoftKit): void {
  shelf(k); potatoes(k); coal(k); crock(k); bricks(k); pipeEnd(k); stool(k);
  // Kopott korlát a lépcső mellett, vaskampókon.
  const { stairs: S, hut } = C, x = hut.x1 - hut.wall - 0.06, z1 = S.from - (S.first - 1) * S.run, y1 = -(S.first - 1) * S.rise + 0.86;
  k.at({ x: 0, z: 0, yaw: 0 });
  k.bar('timber', [x, 0.8, S.from + 0.02], [x, y1, z1 + 0.06], 0.042, 0.05, 0xa88c6c, 0.003);
  for (const t of [0.08, 0.5, 0.92]) k.box('iron', x, x + 0.07, 0.8 + (y1 - 0.8) * t - 0.045, 0.8 + (y1 - 0.8) * t - 0.03, S.from + (z1 - S.from) * t - 0.008, S.from + (z1 - S.from) * t + 0.008, IRON);
}

/** A táró berendezése a rácsig: ácsolat, sínek, talpfák, a cső, kövek. */
export function furnishTunnel(k: LoftKit): void {
  const { sets, rails, half, height } = T, place = (s: number, y = 0) => { const p = tunnelAt(s); k.at({ x: p.x, y: tunnelFloor(s) + y, z: p.z, yaw: (p.yaw * 180) / Math.PI }); };
  // A helyi X a táró keleti oldala, a Z befelé mutat.
  for (let s = sets.from; s < T.dark - 0.5; s += sets.every) {
    place(s);
    const w = sets.post, tone = () => shade(0xa5988a, 0.62 + k.rnd() * 0.4), top = height - 0.12;
    for (const e of [-1, 1]) {
      k.bar('timber', [e * (half - 0.06 + sets.lean), -0.05, 0], [e * (half - 0.1), top - w, (k.rnd() - 0.5) * 0.05], w, w, tone(), 0.01);
      k.bar('timber', [e * (half - 0.02), top - 0.42, 0], [e * (half - 0.34), top - w, 0], 0.07, 0.08, tone(), 0.004);
    }
    k.bar('timber', [-half - 0.04, top - w / 2, 0], [half + 0.04, top - w / 2 + (k.rnd() - 0.5) * 0.05, 0], w, w * 1.05, tone(), 0.012);
    // Bélésdeszkák a keretek közt, itt-ott hiányzik.
    for (let i = 0; i < 5; i++) if (k.rnd() < 0.55 && s + sets.every < T.dark - 0.5) {
      const p = tunnelAt(s + sets.every / 2), y = tunnelFloor(s + sets.every / 2), x = -0.62 + i * 0.31;
      k.at({ x: p.x, y, z: p.z, yaw: (p.yaw * 180) / Math.PI });
      k.box('timber', x - 0.11, x + 0.11, top + 0.004, top + 0.03, -sets.every / 2 - 0.07, sets.every / 2 + 0.07, tone());
      place(s);
    }
  }
  for (let s = rails.from; s < T.dark - 0.4; s += rails.every) {
    place(s);
    k.bar('timber', [rails.off - 0.4, 0.004, 0], [rails.off + 0.4, 0.004, 0], 0.045, 0.13, shade(0x6e6258, 0.7 + k.rnd() * 0.4), 0.005);
    for (const e of [-1, 1]) for (const d of [-0.035, 0.035]) k.ball('iron', rails.off + (e * rails.gauge) / 2 + d, 0.03, 0, 0.009, IRON, 0.7, 6);
  }
  k.at({ x: 0, z: 0, yaw: 0 });
  const on = (s: number, off: number, y: number): [number, number, number] => { const p = tunnelAt(s, off); return [p.x, tunnelFloor(s) + y, p.z]; };
  for (const e of [-1, 1]) for (let s = rails.from - 0.25; s < T.dark - 0.5; s += 0.5) {
    const off = rails.off + (e * rails.gauge) / 2;
    k.bar('iron', on(s, off, 0.034), on(s + 0.505, off, 0.034), 0.052, 0.012, RUST);
    k.bar('iron', on(s, off, 0.058), on(s + 0.505, off, 0.058), 0.012, 0.04, RUST);
    k.bar('iron', on(s, off, 0.082), on(s + 0.505, off, 0.082), 0.03, 0.014, 0xb09078);
  }
  // A cső a pincéből: a falból lép be, aztán végig a keleti oldalon megy, bilincsekkel az oszlopokon.
  const { enters, height: h, off, radius } = PIPE, path = [on(enters, half + 0.5, h - 0.06), on(enters, half + 0.12, h - 0.06), on(enters + 0.12, off + 0.05, h - 0.03), on(enters + 0.45, off, h)];
  for (let s = enters + 1; s <= T.dark; s += 1) path.push(on(s, off, h + 0.012 * Math.sin(s * 1.9)));
  k.add('iron', new TubeGeometry(new CatmullRomCurve3(path.map((p) => new Vector3(...p))), 190, radius, 12), RUST, [(T.dark - enters), radius * 6.3]);
  for (let s = sets.from + sets.every; s < T.dark - 0.5; s += sets.every) {
    place(s);
    k.box('iron', off - radius - 0.012, half - 0.08, h - radius - 0.016, h - radius - 0.004, -0.016, 0.016, IRON);
    k.box('iron', off - radius - 0.012, off - radius - 0.002, h - radius - 0.01, h + 0.03, -0.016, 0.016, IRON);
  }
  for (let s = 4.2; s < T.dark; s += 6.1) { const p = tunnelAt(s); k.at({ x: p.x, y: tunnelFloor(s) + h, z: p.z, yaw: (p.yaw * 180) / Math.PI }); for (const d of [-0.013, 0.013]) k.add('iron', new CylinderGeometry(radius * 1.8, radius * 1.8, 0.018, 14).rotateX(Math.PI / 2).translate(off, 0.012 * Math.sin(s * 1.9), d), IRON); }
  for (let i = 0; i < 240; i++) {
    const s = 0.4 + k.rnd() * (T.dark - 1), e = k.rnd() < 0.5 ? -1 : 1, r = 0.012 + k.rnd() ** 3 * 0.09, p = tunnelAt(s, e * (half - 0.2 * k.rnd() ** 2 - 0.02));
    k.at({ x: p.x, y: tunnelFloor(s), z: p.z, yaw: k.rnd() * 360 }, k.rnd() * 90);
    k.add('rock', new DodecahedronGeometry(r, 0).scale(1.2, 0.8, 1), shade(0xb8b0a6, 0.6 + k.rnd() * 0.5));
  }
}

/** A pihenőfülke: pad két kövön, karbidos doboz a kiöntött mésszel, kockás kendő morzsákkal; szemben a csövön friss ütésnyomok. */
export function furnishNiche(k: LoftKit): void {
  const { bench, tin, cloth, lime, width } = T.niche, x = bench.depth / 2, top = bench.height;
  // A helyi X a hátfaltól kifelé, a Z a táró hosszában mutat.
  k.at({ x: NICHE.back, y: NICHE.floor, z: NICHE.z, yaw: 0 });
  for (const z of [-0.42, 0.4]) for (let i = 0; i < 3; i++) k.add('rock', new DodecahedronGeometry(0.115, 1).scale(1.35 - i * 0.08, 0.72, 1.15).rotateY(k.rnd() * 6).translate(x + (k.rnd() - 0.5) * 0.03, 0.07 + i * 0.118, z + (k.rnd() - 0.5) * 0.04), shade(0xb8b0a6, 0.6 + k.rnd() * 0.3));
  for (let i = 0; i < 2; i++) k.box('timber', 0.03 + i * 0.185, 0.21 + i * 0.185, top - 0.034, top - i * 0.002, -width / 2 + 0.07 + i * 0.03, width / 2 - 0.05 - i * 0.04, shade(0xa5988a, 0.75 + k.rnd() * 0.3));
  // Zsákvászon ülőke középen, belapulva.
  k.at({ x: NICHE.back + x + 0.01, y: NICHE.floor + top, z: NICHE.z - 0.06, yaw: 86 });
  folded(k, 0.3, 0.3, 0, 2, 0x8a7a60);

  // A doboz, a fedele mellé támasztva; benne szürke karbiddarabok.
  k.at({ x: NICHE.back + x, y: NICHE.floor + top, z: NICHE.z + tin.at, yaw: 0 });
  const r = tin.radius, h = tin.height, paint = 0x5c6a62;
  k.lathe('iron', 0, 0, 0, [[0, 0.002], [r, 0.002], [r, 0.02], [r * 1.03, 0.024], [r, 0.028], [r, h - 0.03], [r * 1.03, h - 0.026], [r, h - 0.022], [r, h], [r * 0.96, h], [r * 0.95, 0.03], [0, h * 0.62]], paint, 24);
  for (let i = 0; i < 22; i++) { const a = k.rnd() * 6.3, q = Math.sqrt(k.rnd()) * r * 0.78; k.add('rock', new DodecahedronGeometry(0.011 + k.rnd() * 0.012, 0).rotateX(k.rnd() * 6).rotateY(k.rnd() * 6).translate(Math.cos(a) * q, h * 0.68 + k.rnd() * 0.02, Math.sin(a) * q), shade(0xa8a8a4, 0.7 + k.rnd() * 0.5)); }
  k.add('iron', new CylinderGeometry(r * 1.05, r * 1.05, 0.016, 24).rotateX(1.25).translate(0.03, r * 1.0, -r - 0.045), shade(paint, 0.85));

  // Kiöntött mész a padlón: nedves folt, benne fehér, rögös kupac.
  k.at({ x: NICHE.back + bench.depth + lime.out, y: NICHE.floor, z: NICHE.z + lime.at, yaw: 0 });
  k.add('gloss', new SphereGeometry(0.2, 22, 8).scale(1, 0.035, 1.08).translate(0, 0.006, 0), 0x57534b);
  for (let i = 0; i < 70; i++) {
    const a = k.rnd() * 6.3, q = k.rnd() ** 0.8 * 0.15, s = 0.012 + (1 - q / 0.15) * 0.03 * k.rnd() + 0.006;
    k.add('linen', new SphereGeometry(s, 7, 5).scale(1.4, 0.75, 1.2).rotateY(a).translate(Math.cos(a) * q, 0.012 + 0.03 * (1 - q / 0.15), Math.sin(a) * q), shade(0xe8e6de, 0.8 + k.rnd() * 0.3));
  }

  // A kendő kockánként színezve, laza ráncokkal; közepén a morzsák.
  k.at({ x: NICHE.back + x + 0.005, y: NICHE.floor + top, z: NICHE.z + cloth.at, yaw: 21 });
  const n = 18, size = cloth.size, lift = (u: number, v: number) => 0.007 + 0.008 * (1 + Math.sin(u * 9 + v * 4)) * Math.max(Math.abs(u), Math.abs(v)) + 0.01 * Math.max(0, Math.abs(u) + Math.abs(v) - 1.25) * (1 + Math.sin(v * 11));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), p = g.getAttribute('position');
    for (let q = 0; q < p.count; q++) { const u = ((i + p.getX(q) + 0.5) / n) * 2 - 1, v = ((j + p.getZ(q) + 0.5) / n) * 2 - 1; p.setXYZ(q, (u * size) / 2, lift(u, v), (v * size) / 2); }
    g.computeVertexNormals();
    const bars = (i % 3 === 0 ? 1 : 0) + (j % 3 === 0 ? 1 : 0);
    k.add('linen', g, [0xe2d8c6, 0xb0605a, 0x7e2a2a][bars]);
  }
  for (let i = 0; i < 130; i++) {
    const a = k.rnd() * 6.3, q = k.rnd() ** 0.7 * 0.105, big = k.rnd() < 0.09, s = big ? 0.0055 + k.rnd() * 0.004 : 0.0018 + k.rnd() * 0.003, poppy = !big && k.rnd() < 0.45;
    k.add('linen', new DodecahedronGeometry(s, 0).scale(1.2, 0.7, 1).rotateY(a * 3).translate(Math.cos(a) * q, lift(0, 0) + 0.0045 + s * 0.4, Math.sin(a) * q), poppy ? 0x1c1a22 : shade(big ? 0x9a5a26 : 0xc88a48, 0.7 + k.rnd() * 0.5));
  }

  // Az ütésnyomok a cső fülke felőli oldalán: behorpadt, csupasz fém, körülötte lepattogzott rozsda.
  const { off, height, radius } = PIPE;
  for (const [s, wide] of T.dents) {
    const p = tunnelAt(s, off), a = 0.15 + (k.rnd() - 0.5) * 0.7;
    k.at({ x: p.x, y: tunnelFloor(s) + height + 0.012 * Math.sin(s * 1.9), z: p.z, yaw: 0 });
    for (const [size, out, color] of [[1.5, 0.0004, 0x4a2c20], [1, 0.0016, 0x5f5a55]] as const) k.add(size > 1 ? 'iron' : 'gloss', new SphereGeometry(wide * size, 12, 8).scale(0.14, 1, 1.25).rotateZ(-a).translate(-Math.cos(a) * (radius + out), Math.sin(a) * (radius + out), 0), color);
  }
}

/** A vasrács a táró végén, lakattal és zsanérokkal. */
export function grate(k: LoftKit): void {
  const s = T.length, p = tunnelAt(s), { bars, half, height, lock } = T, w = half - 0.02, top = height - 0.24;
  k.at({ x: p.x, y: tunnelFloor(s), z: p.z, yaw: (p.yaw * 180) / Math.PI });
  const rod = (x: number, r = 0.011) => k.add('iron', new CylinderGeometry(r, r, top + 0.05, 10).translate(x, (top - 0.05) / 2, 0), shade(RUST, 0.7 + k.rnd() * 0.5), [0.07, top]);
  for (let x = -w + 0.05; x < w; x += bars) rod(x);
  for (const y of [0.09, 0.62, 1.16, top - 0.06]) k.box('iron', -w, w, y - 0.022, y + 0.022, -0.02, -0.011, shade(RUST, 0.8));
  // Az ajtó kerete: két vastagabb rúd, zsanérok és a reteszfül.
  for (const x of [-0.5, lock.off + 0.03]) k.box('iron', x - 0.02, x + 0.02, 0.05, top - 0.02, -0.03, 0.01, shade(RUST, 0.9));
  for (const y of [0.32, 1.42]) { k.add('iron', new CylinderGeometry(0.02, 0.02, 0.11, 12).translate(-0.53, y, -0.025), IRON); k.box('iron', -0.53, -0.3, y - 0.02, y + 0.02, -0.036, -0.028, IRON); }
  const { off, y } = lock;
  k.box('iron', off - 0.12, off + 0.1, y - 0.014, y + 0.014, -0.044, -0.03, IRON);
  // A lakat.
  k.box('iron', off - 0.042, off + 0.042, y - 0.125, y - 0.045, -0.077, -0.043, 0xb3a184);
  k.box('iron', off - 0.046, off + 0.046, y - 0.052, y - 0.042, -0.08, -0.04, 0x8f8068);
  k.add('iron', new TorusGeometry(0.03, 0.0065, 8, 16, Math.PI).translate(off, y - 0.03, -0.058), 0xc8c0b4);
  for (const e of [-1, 1]) k.box('iron', off + e * 0.03 - 0.0065, off + e * 0.03 + 0.0065, y - 0.05, y - 0.028, -0.0645, -0.0515, 0xc8c0b4);
  k.tube('gloss', off, y - 0.095, -0.079, 0.005, 0.005, 0.012, 0x050505, 8);
}

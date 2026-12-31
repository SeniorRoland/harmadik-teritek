import { CanvasTexture, Group, MathUtils, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry } from 'three';
import { LOCK, MINE as M } from '../../config';
import { CASSETTE_START } from '../../story/chapter4/puzzles/cassette';
import { TEXTS4 } from '../../story/chapter4/texts.hu';
import { type LoftKind, LoftKit } from '../decor/LoftKit';
import { dialAngle, dialGeometry, digitStrip, handwriting } from '../LockBox';
import { LEDGER, ledgerCanvas } from './ledger';

const { cassette: C } = M.office, { dial: D } = C;

/** Rácz Ottó vaskazettája Gábor asztalán: elöl négy számtárcsa, a fedelén cédula, benne a feljegyzés. Belül a −Z felé néz, a helyén megfordítva áll. */
export class Cassette {
  readonly object = new Group();
  readonly materials: MeshStandardMaterial[];
  private readonly lid = new Group();
  private readonly dials: Mesh[] = [];
  private readonly angles: number[] = [];
  private readonly plain = new MeshStandardMaterial({ color: 0xbfbab0, roughness: 0.6, metalness: 0.25, name: 'cassetteDial' });
  private readonly chosen = new MeshStandardMaterial({ color: 0xd8c8a8, roughness: 0.6, metalness: 0.25, emissive: 0xffc27a, emissiveIntensity: 0.9, name: 'cassetteDial' });
  private readonly label = new MeshStandardMaterial({ color: 0xb8ae9a, roughness: 0.9, name: 'cassetteLabel' });
  private readonly paper = new MeshStandardMaterial({ color: 0xb8ae9a, roughness: 0.9, name: 'ottoNote' });
  private readonly note: Mesh;
  /** Mennyire van nyitva a fedél, 0..1. */
  private lifted = 0;

  constructor(use: (kind: LoftKind) => MeshStandardMaterial) {
    const { object, lid } = this, { w, h, d } = C, X = w / 2, t = 0.004, top = 0.026, y1 = h - top, GREEN = 0x46584c, EDGE = 0x2c352f;
    object.name = 'cassette';
    object.position.set(C.x, C.y, C.z);
    object.rotation.y = Math.PI;
    this.materials = [this.plain, this.chosen, this.label, this.paper];
    const put = (parent: Group, kit: LoftKit) => { for (const [kind, g] of kit.merged()) { const m = new Mesh(g, use(kind)); m.castShadow = m.receiveShadow = true; parent.add(m); } };
    const kit = (seed: number) => new LoftKit(seed).at({ x: 0, z: 0, yaw: 0 });

    const body = kit(1852), half = (CASSETTE_START.length * D.pitch) / 2 + 0.003, r = D.radius;
    body.box('gloss', -X, X, 0.003, 0.003 + t, 0, d, GREEN);
    for (const [z0, z1] of [[0, t], [d - t, d]] as const) body.box('gloss', -X, X, 0.003, y1, z0, z1, GREEN);
    for (const s of [-1, 1]) {
      body.box('gloss', s > 0 ? X - t : -X, s > 0 ? X : -X + t, 0.003, y1, t, d - t, GREEN);
      for (const z of [0.02, d - 0.02]) body.tube('leather', s * (X - 0.02), 0, z, 0.007, 0.007, 0.003, 0x1c1a18, 12);
    }
    // A tárcsák foglalata, két végén rovátka jelzi, melyik számjegy számít.
    body.box('iron', -half, half, D.y - r * 0.9, D.y + r * 0.9, -0.0015, 0.0005, 0x1d1a18);
    for (const s of [-1, 1]) {
      body.box('iron', s > 0 ? half : -half - 0.007, s > 0 ? half + 0.007 : -half, D.y - r - 0.004, D.y + r + 0.004, -0.013, 0.001, 0x9a9488);
      body.box('iron', s * (half + 0.0035) - 0.0028, s * (half + 0.0035) + 0.0028, D.y + 0.0065, D.y + 0.0085, -0.0145, -0.0125, 0xf4e6c8);
    }
    for (const y of [D.y - r - 0.007, D.y + r + 0.003]) body.box('iron', -half - 0.007, half + 0.007, y, y + 0.004, -0.005, 0.001, 0x9a9488);
    // Irattartó belül: a feljegyzés alatt régi papírok.
    body.box('card', -X + 0.012, X - 0.012, 0.007, y1 - 0.02, 0.012, d - 0.012, 0xb09c74);
    put(object, body);

    const cover = kit(1886);
    cover.box('gloss', -X - 0.002, X + 0.002, top - t, top, -d - 0.002, 0.002, GREEN);
    for (const [z0, z1] of [[-d - 0.002, -d + t - 0.002], [0.002 - t, 0.002]] as const) cover.box('gloss', -X - 0.002, X + 0.002, 0, top - t, z0, z1, GREEN);
    for (const s of [-1, 1]) cover.box('gloss', s > 0 ? X + 0.002 - t : -X - 0.002, s > 0 ? X + 0.002 : -X - 0.002 + t, 0, top - t, -d + t - 0.002, 0.002 - t, GREEN);
    cover.box('gloss', -X - 0.0025, X + 0.0025, 0, 0.004, -d - 0.0028, -d - 0.0015, EDGE);
    // Összehajtható fogantyú a fedél hátulján.
    cover.add('iron', new TorusGeometry(0.034, 0.0032, 8, 18, Math.PI).rotateX(-Math.PI / 2).scale(1, 1, 0.55).translate(0, top + 0.0035, -0.052), 0xa39c8d);
    lid.position.set(0, y1, d);
    put(lid, cover);
    const label = new Mesh(new PlaneGeometry(...C.label), this.label);
    label.rotation.set(-Math.PI / 2, 0, Math.PI - 0.03);
    label.position.set(0, top + 0.0012, -d + 0.055);
    label.receiveShadow = true;
    label.name = 'cassetteLabel';
    lid.add(label);

    const wheel = dialGeometry(D), last = CASSETTE_START.length - 1;
    CASSETTE_START.forEach((digit, i) => {
      const mesh = new Mesh(wheel, this.plain);
      mesh.position.set((last / 2 - i) * D.pitch, D.y, D.out - 0.004);
      mesh.name = `cassetteDial:${i}`;
      mesh.receiveShadow = true;
      this.dials.push(mesh);
      this.angles.push(dialAngle(digit));
      object.add(mesh);
    });
    const wide = C.note, note = this.note = new Mesh(new PlaneGeometry(wide, wide / LEDGER.ottoNote.aspect), this.paper);
    note.rotation.set(-Math.PI / 2, 0, Math.PI + 0.06);
    note.position.set(0, y1 - 0.0185, d * 0.45);
    note.receiveShadow = true;
    note.name = 'ottoNotePaper';
    note.visible = false;
    object.add(note, lid);
  }

  /** A feliratok képe: megjelenítő nélkül nem készül el. */
  drawLabels(): void {
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!, [w, h] = C.label, W = canvas.width = 1024, H = canvas.height = Math.round((W * h) / w);
    g.fillStyle = '#d2c49e'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgb(90 60 25 / 0.14)';
    for (const [x, y, r] of [[950, 50, 110], [110, 270, 80], [560, 300, 70]] as const) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    const [date, line] = TEXTS4['cassette.label']!.split('\n') as [string, string], words = line.split(' ');
    handwriting(g, [date, words.slice(0, 2).join(' '), words.slice(2).join(' ')], 60, H * 0.27, H * 0.2, W - 110);
    const map = (from: HTMLCanvasElement) => { const m = new CanvasTexture(from); m.colorSpace = SRGBColorSpace; m.anisotropy = 8; return m; };
    this.label.map = map(canvas);
    this.paper.map = map(ledgerCanvas('ottoNote', 768));
    this.plain.map = this.chosen.map = this.chosen.emissiveMap = digitStrip();
    for (const m of this.materials) m.needsUpdate = true;
  }

  /** `selected`: a kiemelt tárcsa, vagy −1. */
  update(dt: number, digits: readonly number[], selected: number, open: boolean): void {
    this.dials.forEach((mesh, i) => {
      const gap = dialAngle(digits[i]!) - this.angles[i]!;
      this.angles[i]! += Math.atan2(Math.sin(gap), Math.cos(gap)) * (1 - Math.exp(-LOCK.spin * dt));
      mesh.rotation.x = this.angles[i]!;
      mesh.material = i === selected ? this.chosen : this.plain;
    });
    if (this.lifted === (open ? 1 : 0)) return;
    this.lifted = open ? Math.min(1, this.lifted + dt / C.lift) : 0;
    this.pose();
  }
  private pose(): void {
    this.lid.rotation.x = MathUtils.degToRad(C.lidDeg) * MathUtils.smoothstep(this.lifted, 0, 1);
    this.note.visible = this.lifted > 0;
  }
  /** Betöltés után, átmenet nélkül. */
  set(digits: readonly number[], open: boolean): void {
    digits.forEach((d, i) => { this.angles[i] = dialAngle(d); });
    this.lifted = open ? 1 : 0;
    this.pose();
    this.update(0, digits, -1, open);
  }
}

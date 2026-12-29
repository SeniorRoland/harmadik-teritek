import { type BufferGeometry, CanvasTexture, CylinderGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, type MeshStandardMaterial, type Object3D, PlaneGeometry, SphereGeometry, SRGBColorSpace } from 'three';
import { MINE as M } from '../../config';
import { freshSwitches, SWITCH_IDS, type Switches } from '../../story/chapter4/puzzles/power';
import { shineDesk } from './deskLight';
import { drawCounter } from './labels';
import { switchAt } from './pieces';

const { power: Q, desk: D, recorder: R } = M, TURN = Math.PI * 2, LEVER = MathUtils.degToRad(Q.lever.deg);
/** Az `on` állás fölfelé mutat. */
const angleOf = (on: boolean): number => (on ? -LEVER : LEVER);

/** Ami a diszpécserszobában és a kapcsolótáblán mozog vagy világít: karok, asztali lámpa, a magnó tekercsei, mutatói és számlálója, a gépház ajtaja. */
export class Machines {
  /** Hat kar a `SWITCH_IDS` sorrendjében, a végén a főbiztosítéké. */
  readonly levers = new Group();
  /** Izzó az asztali lámpában és az emeleti burában. */
  readonly desk = new Group();
  readonly counter: Mesh;
  private readonly dial = new MeshBasicMaterial({ color: 0x9a958a });
  /** A gépház vasajtaja; a szöge radiánban, 0: csukva. */
  readonly pumps = new Group();
  /** Hány foknyira áll nyitva a gépház ajtaja. */
  pumpsOpen = 0;
  private readonly wanted: Switches = freshSwitches();
  private main = true;
  private readonly bulb = new MeshBasicMaterial({ color: 0 });
  private readonly upper = new MeshBasicMaterial({ color: 0x8d8f86 });
  /** A számláló képe: megjelenítő nélkül nem készül el. */
  private face: { canvas: HTMLCanvasElement; map: CanvasTexture } | undefined;
  private shown = -1;
  private readonly reels: Object3D[] = [];
  private readonly needles: { part: Object3D; rest: number }[] = [];
  /** A műszerek saját fénye a modell képén van. */
  private dials: MeshStandardMaterial | undefined;
  private lit = -1;
  private flash = -1;

  constructor(lever: Group) {
    const { levers, desk, pumps } = this, { counter: N } = R;
    levers.name = 'levers';
    [...SWITCH_IDS.map((_, i) => switchAt(i)), [Q.main.x, Q.main.y] as const].forEach(([x, y]) => {
      const one = lever.clone(true);
      // A tábla a folyosó felé néz: a szélessége a világ Z tengelye.
      one.position.set(x, y, 0);
      levers.add(one);
    });
    levers.position.set(Q.x - Q.depth - 0.026, Q.y, Q.z);
    levers.rotation.y = -Math.PI / 2;
    const inside = new Mesh(new SphereGeometry(0.034, 14, 10).translate(D.x, D.y + 0.012, D.z), this.bulb), above = new Mesh(new SphereGeometry(0.036, 14, 10).translate(Q.bulb.x, Q.bulb.y, Q.bulb.z), this.upper);
    inside.name = 'deskBulb';
    above.name = 'upperBulb';
    desk.add(inside, above);
    this.counter = new Mesh(new PlaneGeometry(N.w, N.h), this.dial);
    this.counter.name = 'counter';
    this.counter.position.set(R.x - N.out, R.y + N.up, R.z + N.side);
    this.counter.rotation.y = -Math.PI / 2;
    // Vékony keret a számláló körül.
    const rim = new Mesh(new PlaneGeometry(N.w + 0.01, N.h + 0.01).translate(0, 0, -0.001), new MeshBasicMaterial({ color: 0x2c2a27 }));
    rim.name = 'counterRim';
    this.counter.add(rim);
    pumps.name = 'pumpsDoor';
    pumps.position.set(M.pumps.x0 - 0.05, 0, M.pumps.door - 0.53);
    this.snap();
  }

  /** A betöltött modell mozgó részei. */
  attach(recorder: Object3D): void {
    for (const name of ['reelLeft', 'reelRight']) { const part = recorder.getObjectByName(name); if (part) this.reels.push(part); }
    for (const name of ['needleLeft', 'needleRight']) { const part = recorder.getObjectByName(name); if (part) this.needles.push({ part, rest: part.rotation.z }); }
    recorder.traverse((o) => { if (o instanceof Mesh && (o.material as MeshStandardMaterial).name === 'DETAILS') this.dials = o.material as MeshStandardMaterial; });
    const canvas = document.createElement('canvas');
    drawCounter(canvas, 0);
    const map = this.dial.map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    this.dial.needsUpdate = true;
    this.face = { canvas, map };
    this.shown = this.lit = -1;
  }

  /** A karok ide billennek; `main`: a főbiztosíték a helyén van-e. */
  set(switches: Switches, main = true): void { Object.assign(this.wanted, switches); this.main = main; }
  /** Betöltéskor átmenet nélkül. */
  snap(): void { this.levers.children.forEach((l, i) => { l.rotation.x = angleOf(i < SWITCH_IDS.length ? this.wanted[SWITCH_IDS[i]!] : this.main); }); }

  /** Az asztali lámpa és a skála fényereje, illetve az emeleti izzóé, 0..1. */
  shine(level: number, flash = 0): void {
    if (level === this.lit && flash === this.flash) return;
    this.lit = level;
    this.flash = flash;
    this.bulb.color.set(level > 0 ? D.color : 0x8d8f86).multiplyScalar(level > 0 ? D.glow * level : 0.05);
    this.upper.color.set(flash > 0 ? Q.bulb.color : 0x8d8f86).multiplyScalar(flash > 0 ? Q.bulb.glow * flash : 0.05);
    if (this.dials) this.dials.emissiveIntensity = R.scale.glow * level;
    shineDesk(level, flash);
  }

  /** `at`: a számláló állása; a tekercsek vele együtt forognak. `voice`: mennyire tér ki a két mutató, 0..1. */
  tape(at: number, turned: number, voice: number): void {
    for (const r of this.reels) r.rotation.z = -(turned % 1) * TURN;
    this.needles.forEach(({ part, rest }, i) => { part.rotation.z = rest - R.needle * voice * (i ? 0.85 : 1); });
    const n = Math.round(at);
    if (n === this.shown || !this.face) return;
    this.shown = n;
    drawCounter(this.face.canvas, n);
    this.face.map.needsUpdate = true;
  }

  update(dt: number): void {
    this.levers.children.forEach((l, i) => { l.rotation.x = MathUtils.damp(l.rotation.x, angleOf(i < SWITCH_IDS.length ? this.wanted[SWITCH_IDS[i]!] : this.main), Q.lever.rate, dt); });
    this.pumps.rotation.y = -MathUtils.degToRad(this.pumpsOpen);
  }
}

/** Egy kar: a tengelye az origóban, a gombja +Z felé. */
export function leverParts(add: (geometry: BufferGeometry, color: number) => void): void {
  add(new CylinderGeometry(0.0055, 0.0055, 0.05, 10).rotateX(Math.PI / 2).translate(0, 0, 0.022), 0xa39c8d);
  add(new CylinderGeometry(0.012, 0.009, 0.03, 14).rotateX(Math.PI / 2).translate(0, 0, 0.054), 0x5a1a14);
}

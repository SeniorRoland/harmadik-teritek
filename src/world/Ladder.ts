import { CylinderGeometry, Group, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, TorusGeometry } from 'three';
import { ATTIC, HOUSE, LADDER as L } from '../config';
import { CapsuleCollider } from '../player/CapsuleCollider';
import { loftMaterial } from './atticMaterials';
import { boxesGeometry } from './boxes';
import { shade } from './decor/Kit';
import { type LoftKind, LoftKit } from './decor/LoftKit';
import type { Surfaces } from './surfaces';

const { hatch: H } = ATTIC, LENGTH = H.z1 - H.z0, WIDTH = H.x1 - H.x0, SECTIONS = 3;
/** Ilyen mélyre kerül az ütköző, amíg a létra fent van. */
const AWAY = -50;

/** A padlásfeljáró az előszobában: hevederes deszkalap vaspántokkal és kötéllel, a hátán háromtagú, kicsúszó létrával. */
export class Ladder {
  readonly object = new Group();
  readonly materials: MeshStandardMaterial[] = [];
  readonly collider = new CapsuleCollider(boxesGeometry([{ ...L.solid, y0: 0, y1: L.solid.height }]));
  /** 0: csukva, 1: lent a panel, 2: kicsúszott a létra. */
  private stage = 0;
  private down = false;
  private readonly hinge = new Group();
  private readonly cord = new Group();
  private readonly dark: Mesh;
  private readonly sections: Group[] = [];

  constructor(surfaces: Surfaces) {
    const { object, hinge, cord } = this, y = HOUSE.ceiling, mid = (H.x0 + H.x1) / 2;
    object.name = 'ladder';
    const wood = loftMaterial(surfaces, 'timber'), iron = loftMaterial(surfaces, 'iron'), { tones: T, worn } = L;
    this.materials.push(wood, iron);
    const meshes = (kit: LoftKit, parent: Group) => { for (const [kind, geometry] of kit.merged()) { const m = new Mesh(geometry, kind === ('iron' satisfies LoftKind) ? iron : wood); m.receiveShadow = true; parent.add(m); } };
    const worse = (kit: LoftKit, color: number) => shade(color, 0.78 + kit.rnd() * 0.4);

    const frame = new LoftKit(61).at({ x: 0, z: 0, yaw: 0 }), side = 0.06, low = y - 0.011;
    for (const x of [H.x0 - side / 2, H.x1 + side / 2]) frame.bar('timber', [x, low, H.z0 - side - 0.012], [x, low, H.z1 + side + 0.012], side, 0.026, worse(frame, T.frame));
    for (const z of [H.z0 - side / 2, H.z1 + side / 2]) frame.bar('timber', [H.x0, low + 0.002, z], [H.x1, low + 0.002, z], side, 0.026, worse(frame, T.frame));
    for (const x of [H.x0 - side / 2, H.x1 + side / 2]) frame.nails([x, low - 0.013, H.z0], [x, low - 0.013, H.z1], 4, 0.0045);
    meshes(frame, object);
    // A csukott lap rései mögött sötét van; nyitva a padlás látszik.
    this.dark = new Mesh(new PlaneGeometry(WIDTH, LENGTH).rotateX(Math.PI / 2).translate(mid, y + 0.002, (H.z0 + H.z1) / 2), new MeshBasicMaterial({ color: 0x020202, fog: false }));
    object.add(this.dark, hinge);

    // A lap a zsanértól dél felé fekszik; a helyi −Y néz a szobába.
    hinge.position.set(mid, y - 0.004, H.z0 + 0.004);
    const panel = new LoftKit(62).at({ x: 0, z: 0, yaw: 0 }), w = WIDTH / 2 - 0.004, long = LENGTH - 0.008;
    let x = -w;
    for (const wide of L.boards) {
      // Eltérő szélességű, kissé megvetemedett deszkák, egyenetlen véggel.
      const sag = panel.rnd() * 0.003, short = panel.rnd() * 0.008;
      panel.box('timber', x + 0.0025, x + wide - 0.0025, -0.014 - sag, -sag, 0.002, long - short, worse(panel, T.board));
      x += wide;
    }
    for (const z of [0.2, long - 0.17]) {
      panel.bar('timber', [-w + 0.035, -0.025, z + 0.006], [w - 0.03, -0.025, z - 0.004], 0.022, 0.085, worse(panel, T.batten), worn / 2);
      for (const e of [-1, 1]) panel.nails([-w + 0.07, -0.037, z + e * 0.022], [w - 0.07, -0.037, z - e * 0.022], 4, 0.0045);
    }
    for (const e of [-1, 1]) {
      // Kovácsolt pánt a zsanértól a deszkákon végig.
      const at = e * w * 0.62;
      panel.box('iron', at - 0.019, at + 0.019, -0.0195, -0.013, 0, 0.15, T.iron);
      panel.tube('iron', at, -0.02, 0.15, 0.024, 0.024, 0.007, T.iron, 12);
      panel.add('iron', new CylinderGeometry(0.009, 0.009, 0.06, 10).rotateZ(Math.PI / 2).translate(at, -0.014, 0.002), T.iron);
      panel.nails([at, -0.0205, 0.035], [at, -0.0205, 0.15], 3, 0.005);
    }
    panel.add('iron', new TorusGeometry(0.017, 0.0032, 7, 16).translate(L.cord.x - mid, -0.024, L.cord.z - H.z0), T.iron);
    meshes(panel, hinge);
    for (let s = 0; s < SECTIONS; s++) {
      const kit = new LoftKit(63 + s).at({ x: 0, z: 0, yaw: 0 }), half = L.width / 2 - s * 0.024, base = 0.004 + s * 0.026, d = L.thickness, section = new Group();
      for (const e of [-1, 1]) kit.bar('timber', [e * half, base + 0.03, 0], [e * half, base + 0.03, L.section], d, 0.06, worse(kit, T.rail), worn / 2);
      for (let z = L.rungs / 2; z < L.section; z += L.rungs) {
        // A fokok a taposástól kerekek és világosabbak, egyik sem áll egészen egyenesen.
        const skew = (kit.rnd() - 0.5) * 0.012, wide = 0.056 + kit.rnd() * 0.014;
        kit.bar('timber', [-half, base + 0.024, z - skew], [half, base + 0.024, z + skew], 0.026, wide, worse(kit, T.rung), worn);
        for (const e of [-1, 1]) kit.nails([e * half, base + 0.061, z + e * skew - 0.012], [e * half, base + 0.061, z + e * skew + 0.012], 2, 0.004);
      }
      meshes(kit, section);
      section.visible = false;
      this.sections.push(section);
      hinge.add(section);
    }

    // Foszlott kötél csomókkal, a végén kopott fafogantyú.
    const rope = new LoftKit(66).at({ x: 0, z: 0, yaw: 0 }), end = -L.cord.length;
    rope.tube('timber', 0, end, 0, 0.0055, 0.0055, -end, T.rope, 7);
    for (const v of [-0.012, end + 0.045]) rope.ball('timber', 0, v, 0, 0.012, T.rope, 0.9, 8);
    rope.lathe('timber', 0, end - 0.045, 0, [[0, 0], [0.012, 0.002], [0.018, 0.02], [0.015, 0.05], [0.017, 0.07], [0.009, 0.08], [0, 0.081]], T.rung, 12);
    cord.position.set(L.cord.x - mid, -0.028, L.cord.z - H.z0);
    meshes(rope, cord);
    hinge.add(cord);
    this.pose();
  }

  /** Lent van, és fel lehet rajta mászni. */
  get ready(): boolean { return this.stage === 2; }
  /** Nyitva van a mennyezet: a két szint egymásra lát. */
  get open(): boolean { return this.stage > 0; }
  get moving(): boolean { return this.down && this.stage < 2; }

  pull(): void { this.down = true; }

  /** Azonnal a megadott állásban; betöltéskor és fejezetkezdéskor. */
  set(down: boolean): void { this.down = down; this.stage = down ? 2 : 0; this.pose(); }

  /** Igaz, ha mozdult. */
  update(dt: number): boolean {
    if (!this.moving) return false;
    this.stage = Math.min(2, this.stage + dt / (this.stage < 1 ? L.drop : L.slide));
    this.pose();
    return true;
  }

  private pose(): void {
    const drop = MathUtils.smoothstep(this.stage, 0, 1), slide = MathUtils.smoothstep(this.stage, 1, 2);
    this.hinge.rotation.x = MathUtils.degToRad(L.angleDeg) * drop;
    this.cord.rotation.x = -this.hinge.rotation.x;
    this.dark.visible = !this.open;
    this.sections.forEach((s, i) => { s.visible = this.stage > 0; s.position.z = ((L.reach - L.section) / (SECTIONS - 1)) * i * slide; });
    this.collider.setTransform(place.makeTranslation(0, this.stage > 0.5 ? 0 : AWAY, 0));
  }
}
const place = new Matrix4();

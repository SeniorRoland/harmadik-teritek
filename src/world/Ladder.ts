import { CylinderGeometry, Group, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, type Texture } from 'three';
import { ATTIC, HOUSE, LADDER as L } from '../config';
import { CapsuleCollider } from '../player/CapsuleCollider';
import { boxesGeometry } from './boxes';
import { Kit } from './decor/Kit';

const { hatch: H } = ATTIC, LENGTH = H.z1 - H.z0, WIDTH = H.x1 - H.x0, WOOD = 0x9b7a52, SECTIONS = 3;
/** Ilyen mélyre kerül az ütköző, amíg a létra fent van. */
const AWAY = -50;

/** A padlásfeljáró az előszobában: a mennyezetbe simuló lap zsinórral, a hátán háromtagú, kicsúszó létrával. */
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
  private readonly sections: Mesh[] = [];
  private readonly painted: MeshStandardMaterial;

  constructor() {
    const { object, hinge, cord } = this, y = HOUSE.ceiling, mid = (H.x0 + H.x1) / 2, t = 0.045;
    object.name = 'ladder';
    const wood = this.painted = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
    this.materials.push(wood);
    const mesh = (kit: Kit) => { const m = new Mesh(kit.merged()[0]![1], wood); m.receiveShadow = true; return m; };

    const frame = new Kit(61).at({ x: 0, z: 0, yaw: 0 }), edge = 0xb9ab93;
    for (const [a, b] of [[H.x0 - t, H.x0], [H.x1, H.x1 + t]] as const) frame.wood({ x0: a, x1: b, y0: y - 0.018, y1: y + 0.002, z0: H.z0 - t, z1: H.z1 + t }, edge);
    for (const [a, b] of [[H.z0 - t, H.z0], [H.z1, H.z1 + t]] as const) frame.wood({ x0: H.x0, x1: H.x1, y0: y - 0.018, y1: y + 0.002, z0: a, z1: b }, edge);
    // A csukott lap rései mögött sötét van; nyitva a padlás látszik.
    this.dark = new Mesh(new PlaneGeometry(WIDTH, LENGTH).rotateX(Math.PI / 2).translate(mid, y - 0.002, (H.z0 + H.z1) / 2), new MeshBasicMaterial({ color: 0x020202, fog: false }));
    object.add(mesh(frame), this.dark, hinge);

    // A lap a zsanértól dél felé fekszik; a helyi −Y néz a szobába.
    hinge.position.set(mid, y - 0.004, H.z0 + 0.004);
    const panel = new Kit(62).at({ x: 0, z: 0, yaw: 0 }), w = WIDTH / 2 - 0.004, long = LENGTH - 0.008;
    for (let i = 0; i < 4; i++) panel.wood({ x0: -w + (i * w) / 2 + 0.001, x1: -w + ((i + 1) * w) / 2 - 0.001, y0: -0.012, y1: 0, z0: 0, z1: long }, i % 2 ? 0xa99a80 : 0xb1a288);
    hinge.add(mesh(panel));
    for (let s = 0; s < SECTIONS; s++) {
      const kit = new Kit(63 + s).at({ x: 0, z: 0, yaw: 0 }), half = L.width / 2 - s * 0.024, low = 0.004 + s * 0.026, d = L.thickness;
      for (const e of [-1, 1]) kit.wood({ x0: e * half - d / 2, x1: e * half + d / 2, y0: low, y1: low + 0.06, z0: 0, z1: L.section }, WOOD);
      for (let z = L.rungs / 2; z < L.section; z += L.rungs) kit.wood({ x0: -half, x1: half, y0: low + 0.012, y1: low + 0.036, z0: z - 0.035, z1: z + 0.035 }, 0xa98a62);
      const section = mesh(kit);
      section.visible = false;
      this.sections.push(section);
      hinge.add(section);
    }

    const string = new MeshStandardMaterial({ color: 0xb9ad93, roughness: 0.9 });
    this.materials.push(string);
    cord.position.set(L.cord.x - mid, -0.012, L.cord.z - H.z0);
    cord.add(new Mesh(new CylinderGeometry(0.0035, 0.0035, L.cord.length, 6).translate(0, -L.cord.length / 2, 0), string), new Mesh(new SphereGeometry(0.018, 12, 8).scale(1, 1.4, 1).translate(0, -L.cord.length, 0), string));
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

  setArt(map: Texture): void { this.painted.map = map; this.painted.needsUpdate = true; }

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

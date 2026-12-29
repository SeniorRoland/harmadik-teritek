import {
  BoxGeometry, type Camera, DirectionalLight, Group, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial,
  PlaneGeometry, Quaternion, Scene, Vector3, type Material,
} from 'three';
import { INSPECT, INTERACT, REFLECTION, SMALL_PROPS } from '../config';
import type { EveryClueId } from '../story/chapter3/types';

export type Inspectable = Extract<EveryClueId, 'photo' | 'girlPhoto' | 'envelope' | 'diary' | 'letter' | 'hearing'>;
export interface InspectMaterials { letter: Material; hearing: Material; paper: Material; photoFront: Material; photoBack: Material; girlFront: Material; girlBack: Material; envelopeFront: Material; envelopeBack: Material; diaryFront: Material; diaryBack: Material; diaryPages: Material; edge: Material }
/** Ezeknek a hátlapján van az, amiért nyomnak számítanak. */
const TURNED: readonly Inspectable[] = ['photo', 'girlPhoto'];
/** Ezek teleírt lapok: az elejüket kell elolvasni. */
export const isSheet = (id: Inspectable | undefined): id is 'letter' | 'hearing' => id === 'letter' || id === 'hearing';

const RIGHT = new Vector3(1, 0, 0);
const UP = new Vector3(0, 1, 0);
const FORWARD = new Vector3(0, 0, 1);
const turn = new Quaternion();
const facing = new Vector3();

/** Kézbe vett tárgy a kamera előtt. Saját jelenete van, amelyet az elmosott háttér fölé rajzol a renderelő. */
export class Inspector {
  readonly scene = new Scene();
  active: Inspectable | undefined;
  private readonly rig = new Group();
  private readonly meshes: Readonly<Record<Inspectable, Mesh>>;
  private readonly dim: Mesh;
  private zoomLevel = 1;
  private readSeconds = 0;
  private read = false;

  constructor(m: InspectMaterials) {
    // A doboz lapjai: +x, −x, +y, −y, +z (a kamera felé néz), −z (hátlap).
    const card = (size: readonly [number, number, number], front: Material, back: Material) =>
      new Mesh(new BoxGeometry(...size), [m.edge, m.edge, m.edge, m.edge, front, back]);
    this.meshes = {
      photo: card(SMALL_PROPS.photo, m.photoFront, m.photoBack), girlPhoto: card(SMALL_PROPS.girlPhoto, m.girlFront, m.girlBack),
      letter: card(SMALL_PROPS.letter, m.letter, m.paper), hearing: card(SMALL_PROPS.hearing, m.hearing, m.paper),
      envelope: card(SMALL_PROPS.envelope, m.envelopeFront, m.envelopeBack),
      // A gerince balra van, a többi élén a lapok látszanak.
      diary: new Mesh(new BoxGeometry(...SMALL_PROPS.diary), [m.diaryPages, m.edge, m.diaryPages, m.diaryPages, m.diaryFront, m.diaryBack]),
    };
    // A jobb oldali élen a lapok függőlegesen futnak.
    const uv = this.meshes.diary.geometry.getAttribute('uv');
    for (let i = 0; i < 4; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
    const dim = this.dim = new Mesh(new PlaneGeometry(20, 20), new MeshBasicMaterial({
      color: 0x000000, transparent: true, opacity: 1 - INTERACT.backgroundDim, depthTest: false, depthWrite: false,
    }));
    dim.position.z = -1;
    dim.renderOrder = -1;
    const key = new DirectionalLight(0xffe2bd, 1.6);
    key.position.set(-0.4, 0.6, 1);
    this.rig.add(dim, key, key.target, ...Object.values(this.meshes));
    key.target.position.z = -INTERACT.inspectDistance;
    this.rig.visible = false;
    this.scene.add(this.rig, new HemisphereLight(0xffffff, 0x8a8078, 0.8));
  }

  get photo(): Mesh { return this.meshes.photo; }
  /** A fénykép előlapjának anyaga: ide kerül a bányászfotó. */
  get photoFront(): Material { return (this.meshes.photo.material as Material[])[4]!; }
  /** A hátlapja, rajta az idegen kézírás. */
  get photoBack(): Material { return (this.meshes.photo.material as Material[])[5]!; }
  /** Annuska képe: az eleje a falon lógó képről készül. */
  get girlFront(): Material { return (this.meshes.girlPhoto.material as Material[])[4]!; }
  get distance(): number { return INTERACT.inspectDistance / this.zoomLevel; }

  open(id: Inspectable, camera: Camera): void {
    this.active = id;
    this.rig.visible = this.dim.visible = true;
    this.zoomLevel = 1;
    this.readSeconds = 0;
    this.read = false;
    this.rig.position.copy(camera.position);
    this.rig.quaternion.copy(camera.quaternion);
    for (const [key, mesh] of Object.entries(this.meshes)) mesh.visible = key === id;
    const { quaternion } = this.meshes[id], tilt = id === 'photo' || id === 'girlPhoto' ? undefined : INSPECT.tilt[id];
    quaternion.identity();
    if (tilt) quaternion.setFromAxisAngle(UP, MathUtils.degToRad(tilt[0])).multiply(turn.setFromAxisAngle(FORWARD, MathUtils.degToRad(tilt[1])));
    this.placeMesh();
  }

  close(): void {
    this.active = undefined;
    this.rig.visible = false;
  }

  /** A záró jelenetben Dani kezében: `up` alulról emeli be, `beside` az arc mellé viszi (0..1). */
  hold(camera: Camera, up: number, beside: number): void {
    const { distance, hidden, low, beside: side, tiltDeg } = REFLECTION.photo;
    const { photo } = this.meshes;
    this.rig.visible = photo.visible = true;
    this.dim.visible = false;
    this.rig.position.copy(camera.position);
    this.rig.quaternion.copy(camera.quaternion);
    const mix = (a: number, b: number, c: number) => MathUtils.lerp(MathUtils.lerp(a, b, up), c, beside);
    photo.position.set(mix(hidden.x, low.x, side.x), mix(hidden.y, low.y, side.y), -distance);
    photo.quaternion.setFromAxisAngle(FORWARD, MathUtils.degToRad(tiltDeg) * (1 - beside * 0.5));
  }

  release(): void { this.rig.visible = false; }

  /** Húzás képpontban. */
  rotate(dx: number, dy: number): void {
    if (!this.active) return;
    const q = this.meshes[this.active].quaternion;
    q.premultiply(turn.setFromAxisAngle(UP, dx * INSPECT.dragSpeed));
    q.premultiply(turn.setFromAxisAngle(RIGHT, dy * INSPECT.dragSpeed)).normalize();
  }

  /** Görgő: a felfelé görgetés (negatív érték) közelít. */
  zoom(delta: number): void {
    const next = this.zoomLevel * Math.exp(-delta * INSPECT.wheelSpeed);
    this.zoomLevel = MathUtils.clamp(next, INTERACT.inspectZoomMin, INTERACT.inspectZoomMax);
    this.placeMesh();
  }

  /** Egyszer adja vissza a képet: amikor a játékos elolvasta a hátlapját. */
  update(dt: number): Inspectable | undefined {
    if (!this.active || this.read || !(TURNED.includes(this.active) || isSheet(this.active))) return undefined;
    facing.set(0, 0, 1).applyQuaternion(this.meshes[this.active].quaternion);
    const sheet = isSheet(this.active), visible = (sheet ? -facing.z : facing.z) < -Math.cos(MathUtils.degToRad(INSPECT.readAngleDeg));
    this.readSeconds = visible ? this.readSeconds + dt : 0;
    this.read = this.readSeconds >= (sheet ? INSPECT.paperTime : INSPECT.readTime);
    return this.read ? this.active : undefined;
  }

  private placeMesh(): void {
    if (this.active) this.meshes[this.active].position.set(0, 0, -this.distance);
  }
}

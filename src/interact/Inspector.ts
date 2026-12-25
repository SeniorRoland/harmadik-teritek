import {
  BoxGeometry, type Camera, DirectionalLight, Group, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial,
  PlaneGeometry, Quaternion, Scene, Vector3, type Material,
} from 'three';
import { INSPECT, INTERACT, SMALL_PROPS } from '../config';
import type { ClueId } from '../story/types';

export type Inspectable = Extract<ClueId, 'photo' | 'familyPhoto'>;
export interface InspectMaterials { photoFront: Material; photoBack: Material; familyPhoto: Material; edge: Material }

const RIGHT = new Vector3(1, 0, 0);
const UP = new Vector3(0, 1, 0);
const turn = new Quaternion();
const facing = new Vector3();

/** Kézbe vett tárgy a kamera előtt. Saját jelenete van, amelyet az elmosott háttér fölé rajzol a renderelő. */
export class Inspector {
  readonly scene = new Scene();
  active: Inspectable | undefined;
  private readonly rig = new Group();
  private readonly meshes: Readonly<Record<Inspectable, Mesh>>;
  private zoomLevel = 1;
  private readSeconds = 0;
  private read = false;

  constructor(m: InspectMaterials) {
    // A doboz lapjai: +x, −x, +y, −y, +z (a kamera felé néz), −z (hátlap).
    const card = (size: readonly [number, number, number], front: Material, back: Material) =>
      new Mesh(new BoxGeometry(...size), [m.edge, m.edge, m.edge, m.edge, front, back]);
    this.meshes = {
      photo: card(SMALL_PROPS.photo, m.photoFront, m.photoBack),
      familyPhoto: card(SMALL_PROPS.familyPhoto, m.familyPhoto, m.edge),
    };
    const dim = new Mesh(new PlaneGeometry(20, 20), new MeshBasicMaterial({
      color: 0x000000, transparent: true, opacity: 1 - INTERACT.backgroundDim, depthTest: false, depthWrite: false,
    }));
    dim.position.z = -1;
    dim.renderOrder = -1;
    const key = new DirectionalLight(0xffe2bd, 1.6);
    key.position.set(-0.4, 0.6, 1);
    this.rig.add(dim, key, key.target, ...Object.values(this.meshes));
    key.target.position.z = -INTERACT.inspectDistance;
    this.scene.add(this.rig, new HemisphereLight(0xffffff, 0x8a8078, 0.8));
  }

  get distance(): number { return INTERACT.inspectDistance / this.zoomLevel; }

  open(id: Inspectable, camera: Camera): void {
    this.active = id;
    this.zoomLevel = 1;
    this.readSeconds = 0;
    this.read = false;
    this.rig.position.copy(camera.position);
    this.rig.quaternion.copy(camera.quaternion);
    for (const [key, mesh] of Object.entries(this.meshes)) mesh.visible = key === id;
    this.meshes[id].quaternion.identity();
    this.placeMesh();
  }

  close(): void { this.active = undefined; }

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

  /** Egyszer ad igazat: amikor a játékos elolvasta a fénykép hátlapját. */
  update(dt: number): boolean {
    if (this.active !== 'photo' || this.read) return false;
    facing.set(0, 0, 1).applyQuaternion(this.meshes.photo.quaternion);
    const backVisible = facing.z < -Math.cos(MathUtils.degToRad(INSPECT.readAngleDeg));
    this.readSeconds = backVisible ? this.readSeconds + dt : 0;
    this.read = this.readSeconds >= INSPECT.readTime;
    return this.read;
  }

  private placeMesh(): void {
    if (this.active) this.meshes[this.active].position.set(0, 0, -this.distance);
  }
}

import { Box3, Frustum, InstancedMesh, Matrix4, Mesh, type Object3D, type PerspectiveCamera, Plane, Sphere, Vector3, type Vector3Like } from 'three';
import { ATTIC, HOUSE, ROOMS } from '../config';
import { cellarDoorway } from './layout';
import { aloft } from './rooms';

/** Ezt a réteget egyik kamera sem látja. */
export const UNSEEN = 31;

const { hatch: H, sight } = ATTIC, HALL = ROOMS.find((r) => r.id === 'hall')!;
const hole = new Box3(new Vector3(H.x0, HOUSE.ceiling, H.z0), new Vector3(H.x1, ATTIC.rise, H.z1)), middle = hole.getCenter(new Vector3());
/** A nyílás alsó éle, körben. */
const corners = ([[H.x0, H.z0], [H.x1, H.z0], [H.x1, H.z1], [H.x0, H.z1]] as const).map(([x, z]) => new Vector3(x, HOUSE.ceiling, z));
/** Egy nyílás négy éle körben, és egy pont a közepén, amelyik a szemből nézve belül van. */
interface Portal { corners: readonly Vector3[]; middle: Vector3 }
const D = cellarDoorway(), HATCH: Portal = { corners, middle };
/** A nyitott pinceajtó, a lépcsőről felnézve. */
export const CELLAR_DOOR: Portal = {
  corners: ([[D.x0, D.y0], [D.x1, D.y0], [D.x1, D.y1], [D.x0, D.y1]] as const).map(([x, y]) => new Vector3(x, y, D.z0)), middle: new Vector3((D.x0 + D.x1) / 2, D.y1 / 2, D.z1),
};
const frustum = new Frustum(), matrix = new Matrix4(), sphere = new Sphere(), sides = corners.map(() => new Plane());

/** Lentről csak az előszobából és a küszöbei mellől lehet a nyíláson át a padlásra látni; fentről bárhonnan. */
export const nearHatch = ({ x, y, z }: Vector3Like): boolean => aloft(y) || (x > HALL.x0 - sight && x < HALL.x1 + sight && z > HALL.z0 - sight && z < HALL.z1);

/** A kamera látómezejében van-e a padlásfeljáró nyílása. */
export function seesHatch(camera: PerspectiveCamera): boolean {
  if (!nearHatch(camera.position)) return false;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  return hole.containsPoint(camera.position) || frustum.intersectsBox(hole);
}

/** Amit a padlásról vagy a pincelépcsőről egy nyíláson át látni lehet: a szemből a nyílás élein át húzott gúla. A többi holmi nem rajzolódik ki. */
export class HatchCull {
  private readonly meshes: Mesh[] = [];
  private on = false;

  /** `roots`: aminek a hálói kimaradhatnak. */
  update(eye: Vector3, roots: () => readonly Object3D[], portal = HATCH): void {
    if (!this.on) {
      this.on = true;
      for (const r of roots()) r.traverse((o) => { if (o instanceof Mesh && o.layers.isEnabled(0)) this.meshes.push(o); });
    }
    sides.forEach((s, i) => { s.setFromCoplanarPoints(eye, portal.corners[i]!, portal.corners[(i + 1) % 4]!); if (s.distanceToPoint(portal.middle) < 0) s.negate(); });
    for (const m of this.meshes) m.layers.set(this.within(m) ? 0 : UNSEEN);
  }

  /** Minden újra látszik. */
  off(): void {
    if (!this.on) return;
    this.on = false;
    for (const m of this.meshes) m.layers.set(0);
    this.meshes.length = 0;
  }

  private within(m: Mesh): boolean {
    const own = m instanceof InstancedMesh ? m : m.geometry;
    if (!own.boundingSphere) own.computeBoundingSphere();
    sphere.copy(own.boundingSphere!).applyMatrix4(m.matrixWorld);
    for (const s of sides) if (s.distanceToPoint(sphere.center) < -sphere.radius) return false;
    return true;
  }
}

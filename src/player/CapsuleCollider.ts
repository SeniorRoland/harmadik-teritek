import { type Box3, type BufferGeometry, DoubleSide, Line3, Matrix4, Ray, Vector3 } from 'three';
import { type ExtendedTriangle, MeshBVH } from 'three-mesh-bvh';
import { PHYSICS, PLAYER } from '../config';

const R = PLAYER.capsuleRadius;
/** A kapszula a lépcsőmagasság fölött kezdődik: ami ennél alacsonyabb, arra fel lehet lépni. */
const SEGMENT_BOTTOM = PLAYER.stepHeight + R;
const SEGMENT_TOP = PLAYER.capsuleHeight - R;

const local = new Vector3();
const segment = new Line3();
const onTriangle = new Vector3();
const onSegment = new Vector3();
const ray = new Ray();

/**
 * Álló kapszula ütközése egy háromszöghálóval (BVH). A feloldás csak vízszintesen tol,
 * a magasságot a talaj adja. A háló csak eltolható és Y körül forgatható.
 */
export class CapsuleCollider {
  private readonly bvh: MeshBVH;
  private readonly toWorld = new Matrix4();
  private readonly toLocal = new Matrix4();
  private readonly query = {
    intersectsBounds: (b: Box3) =>
      b.min.x < segment.start.x + R && b.max.x > segment.start.x - R &&
      b.min.z < segment.start.z + R && b.max.z > segment.start.z - R &&
      b.min.y < segment.end.y + R && b.max.y > segment.start.y - R,
    intersectsTriangle: (t: ExtendedTriangle) => this.pushOut(t),
  };
  private testOnly = false;

  constructor(geometry: BufferGeometry) { this.bvh = new MeshBVH(geometry); }

  /** Mozgó háló (ajtó) új helye. */
  setTransform(matrixWorld: Matrix4): void {
    this.toWorld.copy(matrixWorld);
    this.toLocal.copy(matrixWorld).invert();
  }

  overlaps(feet: Vector3): boolean {
    this.place(feet);
    this.testOnly = true;
    return this.bvh.shapecast(this.query);
  }

  /** Kitolja a lábpontot a hálóból. Igaz, ha mozdított rajta. */
  resolve(feet: Vector3): boolean {
    this.place(feet);
    const { x, z } = segment.start;
    this.testOnly = false;
    this.bvh.shapecast(this.query);
    if (segment.start.x === x && segment.start.z === z) return false;
    local.set(segment.start.x, local.y, segment.start.z).applyMatrix4(this.toWorld);
    feet.x = local.x;
    feet.z = local.z;
    return true;
  }

  /** Az első találat távolsága a sugár mentén, vagy végtelen. */
  raycast(origin: Vector3, direction: Vector3, far: number): number {
    ray.origin.copy(origin);
    ray.direction.copy(direction);
    ray.applyMatrix4(this.toLocal);
    return this.bvh.raycastFirst(ray, DoubleSide, 0, far)?.distance ?? Infinity;
  }

  private place(feet: Vector3): void {
    local.copy(feet).applyMatrix4(this.toLocal);
    segment.start.set(local.x, local.y + SEGMENT_BOTTOM, local.z);
    segment.end.set(local.x, local.y + SEGMENT_TOP, local.z);
  }

  private pushOut(triangle: ExtendedTriangle): boolean {
    if (triangle.closestPointToSegment(segment, onTriangle, onSegment) >= R) return false;
    const dy = onTriangle.y - onSegment.y;
    const needed = Math.sqrt(Math.max(0, R * R - dy * dy));
    const dx = onSegment.x - onTriangle.x, dz = onSegment.z - onTriangle.z;
    const distance = Math.hypot(dx, dz);
    if (needed - distance <= PHYSICS.skin) return false;
    if (this.testOnly) return true;
    if (distance === 0) return false; // nincs irány; a hívó visszalép az utolsó jó helyre
    const push = (needed - distance) / distance;
    segment.start.x = segment.end.x += dx * push;
    segment.start.z = segment.end.z += dz * push;
    return false;
  }
}

/** Minden hálóból kitolja a pontot. Hamis, ha nem fér el: ilyenkor a hívónak vissza kell lépnie. */
export function resolveAll(colliders: readonly CapsuleCollider[], feet: Vector3): boolean {
  for (let i = 0; i < PHYSICS.resolveIterations; i++) {
    let moved = false;
    for (const c of colliders) if (c.resolve(feet)) moved = true;
    if (!moved) break;
  }
  for (const c of colliders) if (c.overlaps(feet)) return false;
  return true;
}

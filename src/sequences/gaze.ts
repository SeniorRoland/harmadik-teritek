import { MathUtils, Vector3 } from 'three';
import type { World } from '../world/World';

const from = new Vector3(), toward = new Vector3();
type Point = { x: number; y: number; z: number };

/** Ránéz-e a játékos a pontra: elég közel van, a nézés iránya közel esik hozzá, és semmi nem takarja. `slack`: a tárgyat tartó bútor doboza ennyivel lóghat elé. */
export function gazesAt(world: World, eye: Point, view: { yaw: number; pitch: number }, at: Point, { near, angleDeg, slack }: { near: number; angleDeg: number; slack: number }): boolean {
  from.set(eye.x, eye.y, eye.z);
  toward.set(at.x, at.y, at.z).sub(from);
  const far = toward.length();
  if (far > near || far === 0) return false;
  toward.divideScalar(far);
  const flat = Math.cos(view.pitch), along = -Math.sin(view.yaw) * flat * toward.x + Math.sin(view.pitch) * toward.y - Math.cos(view.yaw) * flat * toward.z;
  return along > Math.cos(MathUtils.degToRad(angleDeg)) && world.solid.raycast(from, toward, far) > far - slack;
}

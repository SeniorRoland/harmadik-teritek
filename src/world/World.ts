import { Group, type Vector3Like, Vector3 } from 'three';
import { DOOR, HOUSE, INTERACT, PHYSICS } from '../config';
import { CapsuleCollider } from '../player/CapsuleCollider';
import type { MoveInput, PlayerController } from '../player/PlayerController';
import { boxesGeometry } from './boxes';
import type { Door } from './Door';
import { createHouse } from './House';
import { houseLayout, isInsideHouse, yardLayout } from './layout';
import { createYard } from './Yard';

const origin = new Vector3();
const direction = new Vector3();
const scratch = new Vector3();

/** A bejárható tér: a látvány, az ütközés és az ajtók. Megjelenítő nélkül is fut. */
export class World {
  readonly object = new Group();
  readonly doors: readonly Door[];
  readonly colliders: readonly CapsuleCollider[];
  private readonly solid: CapsuleCollider;
  private readonly front: Door | undefined;
  private wasOutside = false;

  constructor() {
    const house = createHouse();
    this.doors = house.doors;
    this.front = house.doors.find((d) => d.id === 'front');
    this.object.add(house.object, createYard());

    const h = houseLayout(), y = yardLayout();
    this.solid = new CapsuleCollider(boxesGeometry([
      ...h.walls, h.floor, h.ceiling, ...h.glass, ...y.ground, ...y.barriers,
    ]));
    this.colliders = [this.solid, ...house.doors.map((d) => d.collider)];
  }

  update(dt: number, player: PlayerController, input: MoveInput, yaw: number): void {
    const time = Math.min(dt, PHYSICS.maxFrameDelta);
    const n = Math.ceil(time / PHYSICS.maxStep);
    for (let i = 0; i < n; i++) {
      for (const d of this.doors) d.step(time / n, player.position, this.colliders, scratch);
      player.substep(time / n, input, yaw);
    }
    this.closeFrontBehind(player.position);
  }

  /** Az az ajtó, amelyre a sugár mutat, ha elérhető távolságban van, és nem takarja fal. */
  doorAt(from: Vector3Like, yaw: number, pitch: number): Door | undefined {
    origin.copy(from);
    direction.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    let nearest = Math.min(INTERACT.range, this.solid.raycast(origin, direction, INTERACT.range));
    let found: Door | undefined;
    for (const d of this.doors) {
      const distance = d.collider.raycast(origin, direction, INTERACT.range);
      if (distance < nearest) { nearest = distance; found = d; }
    }
    return found;
  }

  private closeFrontBehind(p: Vector3): void {
    if (p.x < 0 || p.x > HOUSE.width || p.z < 0 || p.z > HOUSE.depth) this.wasOutside = true;
    else if (this.wasOutside && isInsideHouse(p.x, p.z, DOOR.frontAutoCloseDepth)) {
      this.wasOutside = false;
      this.front?.close();
    }
  }
}

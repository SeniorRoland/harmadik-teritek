import { Group, Vector3 } from 'three';
import { DOOR, HOUSE, PHYSICS } from '../config';
import { CapsuleCollider } from '../player/CapsuleCollider';
import type { MoveInput, PlayerController } from '../player/PlayerController';
import { boxesGeometry } from './boxes';
import type { Door } from './Door';
import { createHouse } from './House';
import { houseLayout, isInsideHouse, yardLayout } from './layout';
import { propBoxes } from './propLayout';
import { Props } from './Props';
import { createYard } from './Yard';

const scratch = new Vector3();

/** A bejárható tér: a látvány, az ütközés és az ajtók. Megjelenítő nélkül is fut. */
export class World {
  readonly object = new Group();
  readonly props = new Props();
  readonly doors: readonly Door[];
  readonly colliders: readonly CapsuleCollider[];
  /** Minden, ami nem mozog. */
  readonly solid: CapsuleCollider;
  private readonly front: Door | undefined;
  /** Betöltés után is igaz, hogy a félbehagyott becsukódás befejeződjön. */
  private wasOutside = true;

  constructor() {
    const house = createHouse();
    this.doors = house.doors;
    this.front = house.doors.find((d) => d.id === 'front');
    this.object.add(house.object, createYard(), this.props.object);

    const h = houseLayout(), y = yardLayout();
    this.solid = new CapsuleCollider(boxesGeometry([
      ...h.walls, h.floor, h.ceiling, ...h.glass, ...y.ground, ...y.barriers,
      ...propBoxes().filter((p) => p.solid).map((p) => p.box),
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

  openDoors(): string[] { return this.doors.filter((d) => d.isOpen).map((d) => d.id); }

  /** Betöltéskor: a felsorolt ajtók nyitva állnak, és az sem csukva, amelyiknek a helyén a játékos áll. */
  restoreDoors(open: readonly string[], player: Vector3): void {
    for (const d of this.doors) if (!d.locked && (open.includes(d.id) || d.collider.overlaps(player))) d.setOpen();
  }

  private closeFrontBehind(p: Vector3): void {
    if (p.x < 0 || p.x > HOUSE.width || p.z < 0 || p.z > HOUSE.depth) this.wasOutside = true;
    else if (this.wasOutside && isInsideHouse(p.x, p.z, DOOR.frontAutoCloseDepth)) {
      this.wasOutside = false;
      this.front?.close();
    }
  }
}

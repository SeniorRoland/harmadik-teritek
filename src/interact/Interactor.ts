import { type Vector3Like, Vector3 } from 'three';
import { INTERACT } from '../config';
import { CapsuleCollider } from '../player/CapsuleCollider';
import type { ClueId } from '../story/types';
import { boxesGeometry } from '../world/boxes';
import type { Door } from '../world/Door';
import { clueTargets } from '../world/propLayout';
import type { World } from '../world/World';

/** Amire a játékos néz: ajtó (zárt is lehet), villanykapcsoló vagy még meg nem talált nyom. */
export interface Target { door?: Door | undefined; clue?: ClueId | undefined; /** Villanykapcsoló: a helyisége. */ lamp?: string | undefined }

/** Zárt ajtó, amelynek megnézése nyom. */
const DOOR_CLUES: Readonly<Record<string, ClueId>> = { back: 'backDoor' };

const origin = new Vector3();
const direction = new Vector3();

export class Interactor {
  private readonly items = clueTargets().map(({ clue, box }) => ({ clue, collider: new CapsuleCollider(boxesGeometry([box])) }));
  private readonly target: Target = {};

  constructor(private readonly world: World) {}

  /** A legközelebbi cél a sugár mentén, ha elérhető és nem takarja semmi. A visszaadott objektum újrahasznosul. */
  pick(from: Vector3Like, yaw: number, pitch: number, found: readonly ClueId[]): Target | undefined {
    origin.copy(from);
    direction.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    let nearest = Math.min(INTERACT.range, this.world.solid.raycast(origin, direction, INTERACT.range));
    let door: Door | undefined, clue: ClueId | undefined, lamp: string | undefined;
    for (const d of this.world.doors) {
      const distance = d.collider.raycast(origin, direction, INTERACT.range);
      if (distance < nearest) { nearest = distance; door = d; }
    }
    for (const item of this.items) {
      if (found.includes(item.clue)) continue;
      const distance = item.collider.raycast(origin, direction, INTERACT.range);
      if (distance < nearest) { nearest = distance; clue = item.clue; }
    }
    for (const s of this.world.switches.targets) {
      const distance = s.collider.raycast(origin, direction, INTERACT.range);
      if (distance < nearest) { nearest = distance; lamp = s.room; }
    }
    if (lamp !== undefined) {
      this.target.clue = this.target.door = undefined;
      this.target.lamp = lamp;
      return this.target;
    }
    this.target.lamp = undefined;
    if (clue === undefined && door !== undefined) {
      const behind = DOOR_CLUES[door.id];
      if (behind !== undefined && !found.includes(behind)) clue = behind;
    }
    if (clue === undefined && door === undefined) return undefined;
    this.target.clue = clue;
    this.target.door = clue === undefined ? door : undefined;
    return this.target;
  }
}

import { type Vector3Like, Vector3 } from 'three';
import { CHAPTER2, GROUND, INTERACT, MINE } from '../config';
import { CapsuleCollider } from '../player/CapsuleCollider';
import type { ClueId } from '../story/types';
import { boxesGeometry } from '../world/boxes';
import type { Door } from '../world/Door';
import { type Box, floorHeight } from '../world/layout';
import { type Found, nearestPrint, type PrintOffers } from './PrintMeasure';
import { clueTargets, type ThingId, thingTargets } from '../world/propLayout';
import { type MineSpot, spotBoxes } from '../world/mine/pieces';
import { BURNT_DOORS, type World } from '../world/World';

/** Amire a játékos néz: ajtó (zárt is lehet), villanykapcsoló vagy még meg nem talált nyom. */
export interface Target { door?: Door | undefined; clue?: ClueId | undefined; /** Villanykapcsoló: a helyisége. */ lamp?: string | undefined; /** A 2. fejezet tárgya. */ thing?: ThingId | undefined; /** Szereplő, akivel beszélni lehet. */ person?: boolean | undefined; /** Megmérhető lábnyom. */ print?: Found | undefined; /** Hely a bányaüzemnél, amelyet meg lehet nézni. */ site?: 'shaft' | MineSpot | undefined }

/** Amit a 2. fejezet hozzátesz: a most megnézhető tárgyak, és akivel beszélni lehet. */
export interface Extras { things: ReadonlySet<ThingId>; person: { x: number; z: number } | undefined; prints: PrintOffers | undefined }

/** Zárt ajtó, amelynek megnézése nyom. */
const DOOR_CLUES: Readonly<Record<string, ClueId>> = { back: 'backDoor' };

/** Milyen messze talál a sugár egy álló alakot: függőleges henger. Végtelen, ha elmegy mellette. */
export function rayToFigure(from: Vector3Like, d: Vector3Like, at: { x: number; z: number }, floor: number): number {
  const { radius, height } = CHAPTER2.figure, ox = from.x - at.x, oz = from.z - at.z;
  const a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - radius * radius, inside = b * b - a * c;
  if (a === 0 || inside < 0) return Infinity;
  const t = (-b - Math.sqrt(inside)) / a, y = from.y + d.y * t;
  return t > 0 && y > floor && y < floor + height ? t : Infinity;
}

const SHAFT_RANGE = MINE.tower.reach;
function shaftBox(): Box { const { x, z, collar: { half, height } } = MINE.tower; return { x0: x - half, x1: x + half, z0: z - half, z1: z + half, y0: GROUND.level, y1: GROUND.level + height }; }

const origin = new Vector3();
const direction = new Vector3();

export class Interactor {
  private readonly items = clueTargets().map(({ clue, box }) => ({ clue, collider: new CapsuleCollider(boxesGeometry([box])) }));
  private readonly things = thingTargets().map(({ thing, box }) => ({ thing, collider: new CapsuleCollider(boxesGeometry([box])) }));
  private readonly shaft = new CapsuleCollider(boxesGeometry([shaftBox()]));
  private readonly spots = spotBoxes().map(({ spot, box }) => ({ spot, collider: new CapsuleCollider(boxesGeometry([box])) }));
  private readonly target: Target = {};
  /** A bányaüzemnél külön: ott a ház tárgyai nem lehetnek célok. */
  private readonly away: Target = {};

  constructor(private readonly world: World) {}

  /** A legközelebbi cél a sugár mentén, ha elérhető és nem takarja semmi. A visszaadott objektum újrahasznosul. */
  pick(from: Vector3Like, yaw: number, pitch: number, found: readonly string[], extras?: Extras, spots?: ReadonlySet<MineSpot>): Target | undefined {
    origin.copy(from);
    direction.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    if (this.world.away) return this.pickAway(spots);
    let nearest = Math.min(INTERACT.range, this.world.solid.raycast(origin, direction, INTERACT.range));
    const reach = nearest;
    this.target.print = undefined;
    if (extras) {
      const special = this.pickExtra(extras, nearest);
      if (special) return special;
    }
    let door: Door | undefined, clue: ClueId | undefined, lamp: string | undefined;
    const { burning } = this.world;
    for (const d of this.world.doors) {
      // A nyitott pinceajtó nem csukható be.
      if ((d.id === 'cellar' && d.isOpen) || (burning && BURNT_DOORS.includes(d.id))) continue;
      const distance = d.collider.raycast(origin, direction, INTERACT.range);
      if (distance < nearest) { nearest = distance; door = d; }
    }
    if (!burning) for (const item of this.items) {
      if (found.includes(item.clue) || (item.clue === 'chair' && this.world.props.chair.up)) continue;
      const distance = item.collider.raycast(origin, direction, INTERACT.range);
      if (distance < nearest) { nearest = distance; clue = item.clue; }
    }
    if (!burning) for (const s of this.world.switches.targets) {
      const distance = s.collider.raycast(origin, direction, INTERACT.range);
      if (distance < nearest) { nearest = distance; lamp = s.room; }
    }
    if (lamp !== undefined) {
      this.target.clue = this.target.door = this.target.thing = this.target.person = undefined;
      this.target.lamp = lamp;
      return this.target;
    }
    this.target.lamp = this.target.thing = this.target.person = undefined;
    if (clue === undefined && door !== undefined && !burning) {
      const behind = DOOR_CLUES[door.id];
      if (behind !== undefined && !found.includes(behind)) clue = behind;
    }
    if (extras?.prints && door === undefined && (clue === undefined || clue === 'footprints')) {
      // Hol éri a tekintet a havat; ami előtte áll, az takarja.
      const t = (GROUND.level - origin.y) / direction.y;
      const print = t > 0 && t < reach + INTERACT.targetMargin ? nearestPrint(extras.prints, origin.x + direction.x * t, origin.z + direction.z * t) : undefined;
      if (print) {
        this.target.print = print;
        this.target.clue = this.target.door = undefined;
        return this.target;
      }
    }
    if (clue === undefined && door === undefined) return undefined;
    this.target.clue = clue;
    this.target.door = clue === undefined ? door : undefined;
    return this.target;
  }

  private pickAway(spots?: ReadonlySet<MineSpot>): Target | undefined {
    const { away, world } = this;
    let nearest = world.solidHere.raycast(origin, direction, INTERACT.range);
    away.door = away.site = undefined;
    // Az akna galléra a torony lábai közt van, ahová nem lehet bemenni: a tekintet a rács közt átér.
    if (this.shaft.raycast(origin, direction, SHAFT_RANGE) < SHAFT_RANGE) { away.site = 'shaft'; return away; }
    for (const d of world.doorsHere) {
      const distance = d.collider.raycast(origin, direction, INTERACT.range);
      if (distance < nearest) { nearest = distance; away.door = d; }
    }
    for (const s of this.spots) {
      if (!spots?.has(s.spot)) continue;
      const distance = s.collider.raycast(origin, direction, INTERACT.range);
      // A tárgy a bútor dobozába is beleérhet: egy kis ráhagyással ő az első.
      if (distance < nearest + INTERACT.targetMargin) { nearest = distance; away.site = s.spot; away.door = undefined; }
    }
    return away.door || away.site ? away : undefined;
  }

  /** A fejezet tárgyai és szereplői elsőbbséget kapnak a mögöttük lévőkkel szemben. */
  private pickExtra({ things, person }: Extras, limit: number): Target | undefined {
    const { target } = this;
    let nearest = limit, thing: ThingId | undefined;
    for (const t of this.things) {
      if (!things.has(t.thing)) continue;
      const distance = t.collider.raycast(origin, direction, INTERACT.range);
      // A tárgy maga is benne lehet a szobában: a doboza kicsit kilóg belőle, ezért előbb talál.
      if (distance < nearest) { nearest = distance; thing = t.thing; }
    }
    let talk = false;
    if (person) {
      const distance = rayToFigure(origin, direction, person, floorHeight(person.x, person.z));
      const wall = Math.min(CHAPTER2.talkRange, this.world.solid.raycast(origin, direction, CHAPTER2.talkRange));
      let door = Infinity;
      for (const d of this.world.doors) door = Math.min(door, d.collider.raycast(origin, direction, CHAPTER2.talkRange));
      talk = distance < Math.min(wall, door) && (thing === undefined || distance < nearest);
    }
    if (!talk && thing === undefined) return undefined;
    target.door = target.clue = target.lamp = undefined;
    target.person = talk;
    target.thing = talk ? undefined : thing;
    return target;
  }
}

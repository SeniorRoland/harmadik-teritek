import type { Vector3 } from 'three';
import { CHAPTER2 as C, DOOR } from '../config';
import type { Figure } from '../world/characters/loadFigure';
import { doorInWay, goAround, type Point } from '../world/characters/walk';
import type { World } from '../world/World';

/** Kinyitja a szereplő útjába eső ajtót; amíg nincs nyitva, annak a helyét adja vissza. */
function openAhead(world: World, who: Figure): Point | undefined {
  for (const d of world.doors) {
    if (d.locked || !doorInWay(who.walk, d)) continue;
    if (!d.isOpen) d.toggle();
    if (d.angle < C.doorOpen * DOOR.openAngleDeg * (Math.PI / 180)) return d;
  }
  return undefined;
}

/** Lép egyet. Kikerüli a játékost, ha az sokáig az útjában áll; ha nem fér el, odébb tolja. */
export function stepFigure(world: World, who: Figure, eye: Vector3, dt: number, yields = false): void {
  who.update(dt, openAhead(world, who) ?? eye, world.probes, world.shownLamps());
  goAround(who.walk, dt, eye, (from, to) => world.passable(from, to), yields);
}

/** Az út onnan, ahol az illető most a legközelebb van hozzá, a megadott pontig; ha már túl van rajta, visszafelé. */
export function along(path: readonly Point[], from: Point, to = path.length - 1): Point[] {
  let near = 0;
  path.forEach((p, i) => { if (Math.hypot(p.x - from.x, p.z - from.z) < Math.hypot(path[near]!.x - from.x, path[near]!.z - from.z)) near = i; });
  return near <= to ? path.slice(near, to + 1) : path.slice(to, near + 1).reverse();
}

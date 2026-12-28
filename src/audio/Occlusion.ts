import type { Vector3Like } from 'three';
import { AUDIO, HOUSE } from '../config';
import { DOOR_LINKS as LINKS, aloft, LOFT, roomAt } from '../world/rooms';
import type { World } from '../world/World';

const reached = new Set<string>();

/** Eljut-e a hang a két helyiség között nyitott (akár résnyire nyitott) ajtókon át. */
function openPath(world: World, from: string, to: string): boolean {
  reached.clear();
  reached.add(from);
  for (let grew = true; grew && !reached.has(to);) {
    grew = false;
    for (let i = 0; i < LINKS.length; i++) {
      const link = LINKS[i]!;
      if (reached.has(link.a) === reached.has(link.b) || world.doors[i]!.angle === 0) continue;
      reached.add(link.a).add(link.b);
      grew = true;
    }
  }
  return reached.has(to);
}

const indoors = (x: number, z: number): boolean => x > 0 && x < HOUSE.width && z > 0 && z < HOUSE.depth;
/** Az udvarról a házban lévő hangforrás nem hallható. A külső ajtók és az ablakok a falban vannak, azok igen. */
export const silentOutside = (x: number, z: number, sourceX: number, sourceZ: number): boolean => !indoors(x, z) && indoors(sourceX, sourceZ);

/** A padláson állva a házban szóló hang: a deszkák alól, tompán hallatszik. */
export const fromBelow = (from: Vector3Like, at: Vector3Like): boolean => roomAt(from.x, from.z, from.y) === LOFT && !aloft(at.y) && indoors(at.x, at.z);

/**
 * Az aluláteresztő szűrő határfrekvenciája. Egy szinten belül csak alaprajzban számol: a padló alatti
 * hang a fölötte lévő helyiségben tisztán szól, így követhető a forrásáig.
 */
export function cutoffBetween(world: World, x: number, z: number, sourceX: number, sourceZ: number): number {
  const from = roomAt(x, z), to = roomAt(sourceX, sourceZ);
  if (from === to && from !== 'outside') return AUDIO.clearCutoff;
  if (!world.blocked(x, z, sourceX, sourceZ, AUDIO.occlusionHeight)) return AUDIO.clearCutoff;
  return openPath(world, from, to) ? AUDIO.openDoorCutoff : AUDIO.occludedCutoff;
}

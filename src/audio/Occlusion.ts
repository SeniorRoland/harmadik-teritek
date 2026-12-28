import type { Vector3Like } from 'three';
import { ATTIC, AUDIO, HOUSE } from '../config';
import { DOOR_LINKS as LINKS, LOFT, roomAt } from '../world/rooms';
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

/** A padlás eltolt helyen áll: ami a házban szól, azt onnan a padló alól kell hallani. Igaz, ha áttette. */
export function fromBelow(x: number, z: number, at: Vector3Like, out: { x: number; y: number; z: number }): boolean {
  out.x = at.x; out.y = at.y; out.z = at.z;
  if (roomAt(x, z) !== LOFT || !indoors(at.x, at.z)) return false;
  out.x += ATTIC.x;
  out.y -= ATTIC.rise;
  return true;
}

/**
 * Az aluláteresztő szűrő határfrekvenciája. Csak alaprajzban számol: a padló alatti
 * hang a fölötte lévő helyiségben tisztán szól, így követhető a forrásáig.
 */
export function cutoffBetween(world: World, x: number, z: number, sourceX: number, sourceZ: number): number {
  const from = roomAt(x, z), to = roomAt(sourceX, sourceZ);
  if (from === to && from !== 'outside') return AUDIO.clearCutoff;
  if (!world.blocked(x, z, sourceX, sourceZ, AUDIO.occlusionHeight)) return AUDIO.clearCutoff;
  return openPath(world, from, to) ? AUDIO.openDoorCutoff : AUDIO.occludedCutoff;
}

import { AUDIO, DOORS, HOUSE } from '../config';
import { roomAt } from '../world/rooms';
import type { World } from '../world/World';

/** Ajtónként a két oldalán lévő helyiség. */
const LINKS = DOORS.map((d) => {
  const dx = d.wall === 'z' ? 0.5 : 0, dz = d.wall === 'x' ? 0.5 : 0;
  return { id: d.id, a: roomAt(d.x - dx, d.z - dz), b: roomAt(d.x + dx, d.z + dz) };
});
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

import type { Vector3Like } from 'three';
import { AUDIO, HOUSE } from '../config';
import { sunken } from '../world/cellarPlan';
import { atMine, COMPRESSOR_ROOM, CONTAINER_ROOM, mineRoom, PLANT_ROOM } from '../world/mine/plan';
import { CELLAR_ROOM, DOOR_LINKS as LINKS, aloft, isUnderground, LOFT, OUTSIDE, roomAt } from '../world/rooms';
import type { World } from '../world/World';

const reached = new Set<string>();
/** A bányaüzem külső ajtói melyik épületé. */
const DOOR_OF: Readonly<Record<string, string>> = { 'mine-front': PLANT_ROOM, 'mine-container': CONTAINER_ROOM, 'mine-compressor': COMPRESSOR_ROOM };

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

/** Hogyan hallatszik egy hang a játékosnál: a szűrő határfrekvenciája, és mennyi jut át belőle. */
export interface Heard { cutoff: number; gain: number }
const heard: Heard = { cutoff: 0, gain: 1 };
/** A bányaüzemnél: egy téren belül tisztán, falon át tompán; nyitott ajtón át alig fogja a fal. A ház innen nem hallatszik. */
function atWorks(world: World, from: Vector3Like, at: Vector3Like): Heard {
  const { gain, door: near } = AUDIO.works, a = mineRoom(from.x, from.z, from.y), b = mineRoom(at.x, at.z, at.y);
  heard.cutoff = AUDIO.clearCutoff;
  heard.gain = atMine(at.x) ? 1 : 0;
  // Az ajtó hangja a falban szól: mindkét oldalán hallatszik.
  const doors = world.mine.doors;
  if (heard.gain === 0 || a === b || doors.some((d) => Math.hypot(d.x - at.x, d.z - at.z) < near)) return heard;
  const open = doors.some((d) => d.angle > 0 && d.def.outside !== undefined && [a, b].includes(DOOR_OF[d.id]));
  heard.cutoff = open ? AUDIO.openDoorCutoff : AUDIO.occludedCutoff;
  if (!open) heard.gain = gain;
  return heard;
}

/** Padlás és pince is lehet a hallgató helye. A visszaadott objektum újrahasznosul. */
export function hearing(world: World, from: Vector3Like, at: Vector3Like): Heard {
  const room = roomAt(from.x, from.z, from.y);
  heard.gain = 1;
  if (atMine(from.x)) return atWorks(world, from, at);
  if (isUnderground(room)) {
    // Lent minden hang a helyéről szól. A ház tompán hallatszik le, a kibontott falon túl már sehogy.
    heard.cutoff = AUDIO.clearCutoff;
    if (sunken(at.y)) return heard;
    const { cutoff, gain } = AUDIO.cellar;
    heard.cutoff = sunken(from.y) ? cutoff : AUDIO.openDoorCutoff;
    heard.gain = room === CELLAR_ROOM ? gain : 0;
    return heard;
  }
  heard.cutoff = fromBelow(from, at) ? AUDIO.loftCutoff : cutoffBetween(world, from.x, from.z, at.x, at.z);
  if (room === OUTSIDE && silentOutside(from.x, from.z, at.x, at.z)) heard.gain = 0;
  return heard;
}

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

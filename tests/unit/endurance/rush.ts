import { propBoxes } from '../../../src/world/propLayout';
import { GROUND, PLAYER, ROOMS, STREET, YARD } from '../../../src/config';
import { PlayerController } from '../../../src/player/PlayerController';
import { floorHeight, houseLayout } from '../../../src/world/layout';
import { inNiche } from '../../../src/world/cellarPlan';
import { roomAt, TUNNEL_ROOM } from '../../../src/world/rooms';
import { World } from '../../../src/world/World';

const DT = 1 / 60;
const RUN = { forward: 1, right: 0, fast: true, crouch: false };
const walls = [...houseLayout().walls, houseLayout().partition].filter((w) => w.y0 < PLAYER.capsuleHeight);

/** Ismételhető álvéletlen: hiba esetén ugyanaz a futás jön elő. */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};

/** Van-e olyan irány, amerre fél másodpercen belül 0,3 m-t haladni lehet. */
function canMove(world: World, x: number, z: number, y = 0): boolean {
  const probe = new PlayerController(world.colliders);
  for (let a = 0; a < 16; a++) {
    probe.teleport(x, z, y);
    for (let i = 0; i < 30; i++) {
      probe.step(DT, RUN, (a * Math.PI) / 8);
      if (Math.hypot(probe.position.x - x, probe.position.z - z) > 0.3) return true;
    }
  }
  return false;
}

const tray = propBoxes().find((b) => b.model === 'showerTray')!.box;

/**
 * 5 percnyi játékidőn át véletlen irányokba rohan, közben ajtókat nyitogat.
 * Hibát dob, ha a játékos falba, zárt helyiségbe vagy a határon túlra jut, illetve ha elakad.
 */
export function rush(x: number, z: number, seed: number): number {
  const world = new World();
  const player = new PlayerController(world.colliders);
  player.teleport(x, z);
  const rnd = random(seed);
  const p = player.position, b = YARD.bounds, { walk, ridge } = STREET;
  let yaw = 0, left = 0, frames = 0;
  for (let t = 0; t < 300; t += DT, frames++) {
    if ((left -= DT) <= 0) {
      left = 0.3 + rnd() * 2.5;
      yaw = rnd() * Math.PI * 2;
      if (rnd() < 0.5) world.doors[Math.floor(rnd() * world.doors.length)]!.toggle();
    }
    world.update(DT, player, { ...RUN, right: rnd() < 0.2 ? 1 : 0 }, yaw);
    const at = `t=${t.toFixed(2)} x=${p.x} z=${p.z}`;
    const room = ROOMS.find((r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1);
    if (room && !room.accessible) throw new Error(`Zárt helyiségben: ${at}`);
    const onStreet = p.z > YARD.gate.z && p.z < ridge.south && p.x > walk.x0 && p.x < walk.x1;
    const inYard = p.z <= YARD.gate.z && p.z > b.z0 && p.x > b.x0 && p.x < b.x1;
    // A zuhanytálcára fel lehet lépni, másra a házban nem.
    const inTray = p.x > tray.x0 && p.x < tray.x1 && p.z > tray.z0 && p.z < tray.z1;
    if ((!onStreet && !inYard) || p.y > (inTray ? tray.y1 : 0) + 1e-6 || p.y < GROUND.level - 1e-6) throw new Error(`Kijutott: ${at}`);
    if (walls.some((w) => p.x > w.x0 && p.x < w.x1 && p.z > w.z0 && p.z < w.z1)) throw new Error(`Falban: ${at}`);
    if (frames % 60 === 0 && !canMove(world, p.x, p.z)) throw new Error(`Elakadt: ${at}`);
  }
  return frames;
}

/** Ugyanez a padláson, a pincében és a táróban, nyitott pinceajtóval: `inside` mondja meg, hol lehet. Visszaadja, mely helyiségekben járt. */
export function rushBelow(start: { x: number; y: number; z: number }, seed: number, inside: (room: string) => boolean): Set<string> {
  const world = new World(), player = new PlayerController(world.colliders), rnd = random(seed), p = player.position, seen = new Set<string>();
  world.doors.find((d) => d.id === 'cellar')!.setOpen();
  player.teleport(start.x, start.z, start.y);
  let yaw = 0, left = 0;
  for (let t = 0, frames = 0; t < 300; t += DT, frames++) {
    if ((left -= DT) <= 0) { left = 0.3 + rnd() * 2.5; yaw = rnd() * Math.PI * 2; }
    world.update(DT, player, { ...RUN, right: rnd() < 0.2 ? 1 : 0 }, yaw);
    const at = `t=${t.toFixed(2)} x=${p.x} y=${p.y} z=${p.z}`, room = roomAt(p.x, p.z, p.y);
    seen.add(room);
    if (room === TUNNEL_ROOM) seen.add(inNiche(p.x, p.z) ? 'fülke' : 'járat');
    if (!inside(room)) throw new Error(`Kijutott (${room}): ${at}`);
    if (Math.abs(p.y - floorHeight(p.x, p.z, p.y)) > 0.35) throw new Error(`Nem a padlón áll: ${at}`);
    if (frames % 60 === 0 && !canMove(world, p.x, p.z, p.y)) throw new Error(`Elakadt: ${at}`);
  }
  return seen;
}

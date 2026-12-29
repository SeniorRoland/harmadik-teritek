import { describe, expect, it } from 'vitest';
import { CELLAR as C, DOORS, GROUND, PHYSICS, PLAYER, TUNNEL as T } from '../../src/config';
import { Interactor } from '../../src/interact/Interactor';
import { PlayerController } from '../../src/player/PlayerController';
import { alongTunnel, cellarFloor, FLOOR_Y, inNiche, LANDING_Y, LANDING_Z, NICHE, tunnelAt, tunnelFloor, vaultAt } from '../../src/world/cellarPlan';
import { floorHeight } from '../../src/world/layout';
import { CELLAR_ROOM, OUTSIDE, roomAt, TUNNEL_ROOM } from '../../src/world/rooms';
import { World } from '../../src/world/World';

const world = new World();
const cellarDoor = world.doors.find((d) => d.id === 'cellar')!;
/** Végigsétál a pontokon, a szokásos léptekkel. Igaz, ha mindet elérte. */
function walk(player: PlayerController, points: readonly { x: number; z: number }[], each = () => {}): boolean {
  for (const to of points) {
    let left = 12;
    while (Math.hypot(to.x - player.position.x, to.z - player.position.z) > 0.12) {
      if ((left -= PHYSICS.maxStep) < 0) return false;
      player.step(PHYSICS.maxStep, { forward: 1, right: 0, fast: false, crouch: false }, Math.atan2(player.position.x - to.x, player.position.z - to.z));
      each();
    }
  }
  return true;
}
const down = [{ x: 4, z: -0.4 }, { x: 4, z: -3.72 }, { x: 5.2, z: -3.72 }, { x: 5.2, z: 0.9 }, { x: 3.3, z: 2.6 }, { x: 3.3, z: 4.4 }];
const along = Array.from({ length: 29 }, (_, i) => tunnelAt(Math.min(T.length - 0.45, i + 1.5)));

describe('pince és táró: hely', () => {
  it('a szint dönti el, a ház, a pince vagy a táró van-e egy ponton', () => {
    expect(roomAt(4, 2)).toBe('pantry');
    expect(roomAt(4, 2, FLOOR_Y)).toBe(CELLAR_ROOM);
    expect(roomAt(4, 2, FLOOR_Y + PLAYER.eyeHeight)).toBe(CELLAR_ROOM);
    expect(roomAt(4, -1)).toBe(CELLAR_ROOM);
    expect(roomAt(5.2, -3)).toBe(OUTSIDE);
    expect(roomAt(5.2, -3, LANDING_Y)).toBe(CELLAR_ROOM);
    const p = tunnelAt(20);
    expect(roomAt(p.x, p.z, tunnelFloor(20))).toBe(TUNNEL_ROOM);
    expect(roomAt(p.x, p.z)).not.toBe(TUNNEL_ROOM);
    expect(floorHeight(4, 2)).toBe(0);
    expect(floorHeight(4, 2, FLOOR_Y)).toBe(FLOOR_Y);
    expect(floorHeight(5.2, -3)).toBe(GROUND.level);
  });
  it('a táró koordinátái oda-vissza egyeznek, és a kanyarban is folytonos', () => {
    for (let s = 0; s <= T.dark; s += 0.37) for (const off of [-0.6, 0, 0.6]) {
      const p = tunnelAt(s, off), back = alongTunnel(p.x, p.z);
      expect(back.s).toBeCloseTo(s, 5);
      expect(back.off).toBeCloseTo(off, 5);
    }
  });
  it('a pince a ház alatt fér el, fej fölött mindenhol marad hely', () => {
    expect(FLOOR_Y + C.room.crown).toBeLessThan(GROUND.level - 0.2);
    expect(vaultAt(C.passage.x1)).toBeGreaterThan(C.passage.height);
    expect(vaultAt(C.hole.x0)).toBeGreaterThan(C.hole.height);
    expect(cellarFloor(4, LANDING_Z - 0.1)).toBeCloseTo(LANDING_Y);
  });
});

describe('pince és táró: járás', () => {
  it('a nyitott pinceajtótól a rácsig végig lehet menni, és vissza is; a rácson túl nem', () => {
    cellarDoor.setOpen();
    const player = new PlayerController([world.solid, cellarDoor.collider]);
    player.teleport(4, 1);
    expect(walk(player, down, () => {
      // A láb a látott padlón jár: egy foknyi eltérés csak a lépcső élén lehet.
      const { x, y, z } = player.position;
      expect(Math.abs(y - floorHeight(x, z, y))).toBeLessThan(C.stairs.rise + 0.03);
    })).toBe(true);
    expect(walk(player, along)).toBe(true);
    const { x, y, z } = player.position, s = alongTunnel(x, z).s;
    expect(y).toBeCloseTo(tunnelFloor(s), 1);
    for (let i = 0; i < 200; i++) player.step(PHYSICS.maxStep, { forward: 1, right: 0, fast: true, crouch: false }, tunnelAt(s).yaw + Math.PI);
    expect(alongTunnel(player.position.x, player.position.z).s).toBeLessThan(T.length);
    expect(walk(player, [...along].reverse())).toBe(true);
    expect(walk(player, [...down].reverse())).toBe(true);
    expect(walk(player, [{ x: 4, z: 1 }])).toBe(true);
    expect(player.position.y).toBeCloseTo(0);
  });
  it('a fülkébe be lehet lépni a padig, és ki is; a pad és a hátfal megállít', () => {
    const player = new PlayerController([world.solid]), at = tunnelAt(T.niche.s);
    player.teleport(at.x, at.z, tunnelFloor(T.niche.s));
    expect(walk(player, [{ x: NICHE.back + T.niche.bench.depth + PLAYER.capsuleRadius + 0.1, z: NICHE.z }])).toBe(true);
    expect(inNiche(player.position.x, player.position.z)).toBe(true);
    expect(roomAt(player.position.x, player.position.z, player.position.y)).toBe(TUNNEL_ROOM);
    for (let i = 0; i < 200; i++) player.step(PHYSICS.maxStep, { forward: 1, right: 0, fast: true, crouch: false }, Math.PI / 2);
    expect(player.position.x).toBeGreaterThan(NICHE.back + T.niche.bench.depth);
    expect(player.position.y).toBeCloseTo(NICHE.floor, 1);
    expect(walk(player, [at, tunnelAt(T.niche.s + 3)])).toBe(true);
  });
  it('csukott pinceajtón nem lehet lemenni', () => {
    cellarDoor.shut();
    const player = new PlayerController([world.solid, cellarDoor.collider]);
    player.teleport(4, 1);
    expect(walk(player, down.slice(0, 1))).toBe(false);
    expect(player.position.z).toBeGreaterThan(DOORS.find((d) => d.id === 'cellar')!.z);
  });
  it('az udvarról a lejáróba nem lehet belépni, mellette a hóban el lehet menni', () => {
    const player = new PlayerController([world.solid]);
    player.teleport(2.6, -2);
    expect(walk(player, [{ x: 4, z: -2 }])).toBe(false);
    player.teleport(2.6, -2);
    expect(walk(player, [{ x: 2.6, z: -4.6 }, { x: 5.4, z: -4.6 }, { x: 5.4, z: -1 }], () => expect(player.position.y).toBeCloseTo(GROUND.level))).toBe(true);
  });
});

it('a sárnyomok állva, másfél méterről is megnézhetők', () => {
  const interactor = new Interactor(world), from = tunnelAt(1), at = tunnelAt(2.6);
  const eye = { x: from.x, y: tunnelFloor(1) + PLAYER.eyeHeight, z: from.z }, dx = at.x - eye.x, dz = at.z - eye.z;
  const target = interactor.pick(eye, Math.atan2(-dx, -dz), Math.atan2(tunnelFloor(2.6) - eye.y, Math.hypot(dx, dz)), [], { things: new Set(['twoPrints'] as const), person: undefined, prints: undefined });
  expect(target?.thing).toBe('twoPrints');
});

it.each([
  ['stool', { x: 5.1, z: 2.5, y: FLOOR_Y }, { x: C.stool.x, y: FLOOR_Y + 0.4, z: C.stool.z }],
  ['stool', { x: 5.1, z: 2.5, y: FLOOR_Y }, { x: C.room.x1, y: FLOOR_Y + C.chalk.y, z: C.chalk.z }],
  ['carbideTin', { x: 2, z: NICHE.z, y: NICHE.floor }, { x: NICHE.back + 0.2, y: NICHE.floor + 0.48, z: NICHE.z + T.niche.tin.at }],
  ['crumbs', { x: 2, z: NICHE.z, y: NICHE.floor }, { x: NICHE.back + 0.2, y: NICHE.floor + 0.42, z: NICHE.z + T.niche.cloth.at }],
  ['dents', { x: 3.1, z: NICHE.z, y: NICHE.floor }, { x: tunnelAt(T.niche.s, C.pipe.off).x, y: NICHE.floor + C.pipe.height, z: NICHE.z }],
] as const)('állva megnézhető: %s', (thing, from, at) => {
  const eye = { x: from.x, y: from.y + PLAYER.eyeHeight, z: from.z }, dx = at.x - eye.x, dz = at.z - eye.z;
  const target = new Interactor(world).pick(eye, Math.atan2(-dx, -dz), Math.atan2(at.y - eye.y, Math.hypot(dx, dz)), [], { things: new Set([thing]), person: undefined, prints: undefined });
  expect(target?.thing).toBe(thing);
});

import { describe, expect, it } from 'vitest';
import { DOORS, HOUSE, PLAYER, ROOMS } from '../../src/config';
import { PlayerController } from '../../src/player/PlayerController';
import { Interactor } from '../../src/interact/Interactor';
import { World } from '../../src/world/World';

const DT = 1 / 60;
const NORTH = 0, WEST = Math.PI / 2, EAST = -Math.PI / 2;
const FORWARD = { forward: 1, right: 0, fast: false, crouch: false };
const RUN = { ...FORWARD, fast: true };
const IDLE = { ...FORWARD, forward: 0 };

function setup(x: number, z: number) {
  const world = new World();
  const player = new PlayerController(world.colliders);
  player.teleport(x, z);
  const run = (seconds: number, yaw: number, input = FORWARD) => {
    for (let t = 0; t < seconds; t += DT) world.update(DT, player, input, yaw);
  };
  /** Egyenesen a pontig megy; hibát ad, ha nem ér oda. */
  const walkTo = (tx: number, tz: number) => {
    for (let i = 0; i < 60 * 40; i++) {
      const dx = tx - player.position.x, dz = tz - player.position.z;
      if (Math.hypot(dx, dz) < 0.1) return;
      world.update(DT, player, FORWARD, Math.atan2(-dx, -dz));
    }
    throw new Error(`Nem ért ide: ${tx}, ${tz}; itt áll: ${player.position.x}, ${player.position.z}`);
  };
  const interactor = new Interactor(world);
  const doorAt = (from: { x: number; y: number; z: number }, yaw: number) => interactor.pick(from, yaw, 0, [])?.door;
  return { world, player, run, walkTo, doorAt };
}

describe('mozgás', () => {
  it('séta 1,9 m/s, gyors séta 2,9 m/s, guggolva nincs gyors séta', () => {
    const { player, run } = setup(6, 25);
    run(1, NORTH);
    expect(player.speed).toBeCloseTo(PLAYER.walkSpeed);
    run(1, NORTH, RUN);
    expect(player.speed).toBeCloseTo(PLAYER.fastSpeed);
    run(1, NORTH, { ...RUN, crouch: true });
    expect(player.speed).toBeCloseTo(PLAYER.walkSpeed);
  });
  it('átlósan sem gyorsabb', () => {
    const { player, run } = setup(6, 20);
    run(1, NORTH, { ...FORWARD, right: 1 });
    expect(player.speed).toBeCloseTo(PLAYER.walkSpeed);
  });
  it('elengedés után megáll', () => {
    const { player, run } = setup(6, 20);
    run(1, NORTH);
    run(0.5, NORTH, IDLE);
    expect(player.speed).toBe(0);
  });
  it('a nézésirányhoz képest mozog', () => {
    const { player, run } = setup(6, 20);
    run(1, WEST);
    expect(player.position.x).toBeLessThan(4.5);
    expect(player.position.z).toBeCloseTo(20);
    const x = player.position.x;
    run(1, NORTH, { ...IDLE, right: 1 });
    expect(player.position.x).toBeGreaterThan(x + 1);
  });
  it('a szem 1,70 m-en van, guggolva 1,05 m-en', () => {
    const { player, run } = setup(6, 20);
    expect(player.eyeY - player.position.y).toBeCloseTo(PLAYER.eyeHeight);
    run(1, NORTH, { ...IDLE, crouch: true });
    expect(player.eyeY - player.position.y).toBeCloseTo(PLAYER.crouchEyeHeight, 2);
  });
});

describe('ütközés', () => {
  it('a falnál sugárnyi távolságban megáll', () => {
    const { player, run } = setup(9.5, 6.5);
    run(4, EAST, RUN);
    expect(player.position.x).toBeCloseTo(HOUSE.width - HOUSE.outerWall / 2 - PLAYER.capsuleRadius, 2);
  });
  it('ferdén a falnak futva végigcsúszik rajta', () => {
    // Kint, a ház déli falánál.
    const { player, run } = setup(8.6, 10);
    run(1.4, -1, RUN);
    expect(player.position.x).toBeGreaterThan(11);
    expect(player.position.z).toBeCloseTo(HOUSE.depth + HOUSE.outerWall / 2 + PLAYER.capsuleRadius, 2);
  });
  it('óriási képkockaidő sem viszi át a falon', () => {
    const { world, player } = setup(11, 7);
    for (let i = 0; i < 50; i++) world.update(5, player, RUN, EAST);
    expect(player.position.x).toBeLessThan(HOUSE.width - HOUSE.outerWall / 2);
  });
});

describe('ajtók', () => {
  const door = (w: World, id: string) => w.doors.find((d) => d.id === id)!;
  it('a résnyire nyitott ajtó résnyire áll, a többi csukva', () => {
    const { world } = setup(6, 6);
    for (const d of DOORS) expect(door(world, d.id).angle > 0, d.id).toBe(d.state === 'ajar');
  });
  it('a csukott ajtó megállít, a nyitott átenged', () => {
    const { world, player, run } = setup(6, 5.5);
    run(3, NORTH);
    expect(player.position.z).toBeGreaterThan(4);
    door(world, 'hall-kitchen').toggle();
    run(3, NORTH);
    expect(player.position.z).toBeLessThan(3);
  });
  it('a zárt ajtó nem nyílik', () => {
    const { world, run } = setup(6, 6);
    for (const id of ['back', 'study', 'cellar']) {
      expect(door(world, id).toggle(), id).toBe(false);
      run(1, NORTH, IDLE);
      expect(door(world, id).angle, id).toBe(0);
    }
  });
  it('a csukódó ajtó nem szorítja falba az útban állót', () => {
    const { world, player, run } = setup(6, 4);
    const d = door(world, 'hall-kitchen');
    player.teleport(6, 5.5);
    d.toggle();
    run(1.5, NORTH, IDLE);
    player.teleport(6, 4);
    d.toggle();
    run(2, NORTH, IDLE);
    expect(world.colliders.some((c) => c.overlaps(player.position))).toBe(false);
  });
  it('a bejárat belépés után becsukódik, de belülről újra kinyitható', () => {
    const { world, player, run, walkTo } = setup(6, 10.5);
    const front = door(world, 'front');
    front.toggle();
    run(1.5, NORTH, IDLE);
    expect(front.isOpen).toBe(true);
    walkTo(6, 6);
    run(1.5, NORTH, IDLE);
    expect(front.angle).toBe(0);
    front.toggle();
    run(1.5, NORTH, IDLE);
    expect(front.isOpen).toBe(true);
    walkTo(6, 10.5);
    expect(player.position.z).toBeGreaterThan(10);
    expect(front.isOpen).toBe(true);
  });
  it('a középen célzott ajtót találja meg, 2 m-ig, falon át nem', () => {
    const { doorAt } = setup(6, 6);
    expect(doorAt({ x: 6, y: 1.7, z: 5.5 }, NORTH)?.id).toBe('hall-kitchen');
    expect(doorAt({ x: 6, y: 1.7, z: 6.5 }, NORTH)).toBeUndefined();
    expect(doorAt({ x: 5.2, y: 1.7, z: 4.5 }, NORTH)).toBeUndefined();
    // A fürdőajtó a kamra felől nézve két fal mögött van.
    expect(doorAt({ x: 7.5, y: 1.7, z: 4.4 }, NORTH)).toBeUndefined();
  });
});

it('a kaputól minden nyitható helyiségbe be lehet jutni, és a házat körbe lehet járni', () => {
  const { player, run, walkTo, doorAt } = setup(PLAYER.start.x, PLAYER.start.z);
  const visited = new Set<string>();
  const go = (x: number, z: number) => {
    walkTo(x, z);
    const room = ROOMS.find((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
    if (room) visited.add(room.id);
  };
  const open = (yaw: number) => {
    const d = doorAt({ x: player.position.x, y: player.eyeY, z: player.position.z }, yaw);
    expect(d?.toggle()).toBe(true);
    run(1.5, yaw, IDLE);
  };
  for (const [x, z] of [[6, 28.6], [6, 11], [-3, 11], [-3, -3], [15, -3], [15, 11], [6, 10.3]] as const) go(x, z);
  open(NORTH); go(6, 6.5);
  open(WEST); go(3, 6.5); go(6, 6.5);
  open(EAST); go(9, 6.5); go(6, 6.5); go(6, 5.4);
  open(NORTH); go(6.4, 1.5);
  open(WEST); go(4, 1.5); go(7.6, 1.5); go(7.6, 2);
  open(EAST); go(10.3, 2);
  expect([...visited].sort()).toEqual(ROOMS.filter((r) => r.accessible).map((r) => r.id).sort());
});

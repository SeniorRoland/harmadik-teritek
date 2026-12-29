import { MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FALLEN_CHAIR, DOORS, INSPECT, PLAYER } from '../../src/config';
import { Inspector } from '../../src/interact/Inspector';
import { Interactor } from '../../src/interact/Interactor';
import { PlayerController } from '../../src/player/PlayerController';
import { CLUE_IDS, type ClueId } from '../../src/story/types';
import { floorHeight } from '../../src/world/layout';
import { propBoxes } from '../../src/world/propLayout';
import { World } from '../../src/world/World';
import { ZoneTracker } from '../../src/world/zones';
import { CLUE_POSES, lookAt } from '../cluePoses';

const IDLE = { forward: 0, right: 0, fast: false, crouch: false };
const poses = Object.entries(CLUE_POSES) as [ClueId, (typeof CLUE_POSES)['table']][];

describe('nyomok a világban', () => {
  const world = new World();
  const interactor = new Interactor(world);
  const aim = (id: ClueId, found: ClueId[] = []) => {
    const { stand, aim: at } = CLUE_POSES[id as keyof typeof CLUE_POSES];
    const y = floorHeight(stand[0], stand[1]) + PLAYER.eyeHeight, { yaw, pitch } = lookAt([stand[0], y, stand[1]], at);
    return interactor.pick({ x: stand[0], y, z: stand[1] }, yaw, pitch, found);
  };
  it('a helyhez kötött nyom kivételével mind célozható', () =>
    expect([...poses.map(([id]) => id), 'yardSnow'].sort()).toEqual([...CLUE_IDS].sort()));
  it.each(poses)('%s: egy szabad helyről álló helyzetben elérhető', (id, { stand }) => {
    const feet = new Vector3(stand[0], floorHeight(stand[0], stand[1]), stand[1]);
    expect(world.colliders.some((c) => c.overlaps(feet))).toBe(false);
    expect(aim(id)?.clue).toBe(id);
  });
  it('a megtalált nyom már nem célozható', () => {
    expect(aim('coat', ['coat'])).toBeUndefined();
    // A zárt ajtó célozható marad, hogy a kilincs zörögjön.
    expect(aim('backDoor', ['backDoor'])).toMatchObject({ clue: undefined, door: { id: 'back' } });
  });
  it('falon át nem célozható', () =>
    expect(interactor.pick({ x: 6, y: 1.55, z: 8 }, Math.PI / 2, 0, [])).toBeUndefined());
});

describe('bútorok', () => {
  const boxes = propBoxes();
  const world = new World();
  it('nem lógnak egymásba', () => {
    const solid = boxes.filter((b) => b.solid);
    for (const [i, { model, box: a }] of solid.entries()) for (const { model: other, box: b } of solid.slice(i + 1)) {
      const apart = a.x1 <= b.x0 + 1e-6 || b.x1 <= a.x0 + 1e-6 || a.z1 <= b.z0 + 1e-6 || b.z1 <= a.z0 + 1e-6 || a.y1 <= b.y0 + 1e-6 || b.y1 <= a.y0 + 1e-6;
      expect(apart, `${model} – ${other}`).toBe(true);
    }
  });
  it.each(DOORS.filter((d) => d.state !== 'locked'))('$id: a lap útjában nincs bútor', (d) => {
    const along = d.hinge === 'min' ? 1 : -1;
    for (let a = 0; a <= 90; a += 5) for (let r = 0.05; r <= d.width; r += 0.05) {
      const u = -along * d.width / 2 + along * r * Math.cos((a * Math.PI) / 180);
      const v = d.swing * r * Math.sin((a * Math.PI) / 180);
      const x = d.x + (d.wall === 'x' ? u : v), z = d.z + (d.wall === 'x' ? v : u);
      for (const { model, box: b } of boxes) {
        if (b.y0 < d.height && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) throw new Error(`${model} az ajtó útjában`);
      }
    }
  });
  it('a feldőlt széknek ott lehet nekimenni, ahol látszik: a padlón, majd az asztalnál', () => {
    const w = new World(), { chair } = w.props, lying = new Vector3(0.75, 0, 5.4), last = FALLEN_CHAIR.slide[3], there = new Vector3(last.x, 0, last.z - 0.35);
    const hits = (at: Vector3) => chair.colliders.some((c) => c.overlaps(at));
    expect([hits(lying), hits(there), chair.up]).toEqual([true, false, false]);
    chair.raise();
    for (let t = 0; t < FALLEN_CHAIR.time + 0.1; t += 1 / 30) chair.update(1 / 30);
    expect([hits(lying), hits(there), chair.up]).toEqual([false, true, true]);
    chair.set(false);
    expect([hits(lying), hits(there), chair.up]).toEqual([true, false, false]);
  });
  it('az asztalnak nem lehet nekimenni', () => {
    const player = new PlayerController(world.colliders);
    player.teleport(3.9, 5);
    for (let i = 0; i < 120; i++) world.update(1 / 60, player, { ...IDLE, forward: 1 }, Math.PI / 2);
    expect(player.position.x).toBeGreaterThan(3.7);
  });
});

it('zónák: ház, ház mögött, nappali ablaka', () => {
  const events: string[] = [];
  const zones = new ZoneTracker((zone, inside) => events.push(`${inside ? '+' : '-'}${zone}`));
  for (const [x, z] of [[6, 12], [6, -2], [6, 12], [2.5, 9.8], [6, 7], [2.5, 7.8], [2.5, 5], [6, 12]] as const) zones.update(x, z);
  // Az első vizsgálat arról is szól, hogy a játékos nincs a házban: a történetnek tudnia kell.
  expect(events.splice(0, 5).sort()).toEqual(['+gardenView', '-behindHouse', '-house', '-living', '-livingWindow']);
  expect(events.filter((e) => !e.includes('gardenView'))).toEqual(['+behindHouse', '-behindHouse', '+house', '+living', '+livingWindow', '-livingWindow', '-house', '-living']);
});

describe('mentett ajtók', () => {
  it('a nyitott ajtók listája visszaállítható', () => {
    const a = new World(), b = new World();
    a.doors.find((d) => d.id === 'hall-kitchen')!.toggle();
    expect(a.openDoors()).toEqual(['hall-kitchen']);
    b.restoreDoors([...a.openDoors(), 'back', 'nincs-ilyen'], new Vector3(6, 0, 6));
    expect(b.openDoors()).toEqual(['hall-kitchen']);
    expect(b.doors.find((d) => d.id === 'hall-kitchen')!.angle).toBeCloseTo(Math.PI / 2);
  });
  it('ha a játékos az ajtónyílásban állt, nem ragad a csukott lapba', () => {
    const w = new World();
    const feet = new Vector3(6, 0, 4);
    w.restoreDoors([], feet);
    expect(w.colliders.some((c) => c.overlaps(feet))).toBe(false);
  });
});

describe('tárgyvizsgálat', () => {
  const setup = () => {
    const plain = new MeshBasicMaterial();
    const camera = new PerspectiveCamera();
    camera.position.set(1, 1.7, 2);
    return { i: new Inspector({ letter: plain, hearing: plain, paper: plain, photoFront: plain, photoBack: plain, girlFront: plain, girlBack: plain, envelopeFront: plain, envelopeBack: plain, diaryFront: plain, diaryBack: plain, diaryPages: plain, edge: plain }), camera };
  };
  it('a teleírt lap az elejéről olvasható, és csak egy idő után számít elolvasottnak', () => {
    const { i, camera } = setup();
    i.open('letter', camera);
    let read: string | undefined;
    for (let t = 0; t < INSPECT.paperTime - 0.5; t += 0.1) read = i.update(0.1) ?? read;
    expect(read).toBeUndefined();
    for (let t = 0; t < 1; t += 0.1) read = i.update(0.1) ?? read;
    expect(read).toBe('letter');
  });
  it('0,35 m-re kerül, a görgő 0,8 és 2,0 között közelít', () => {
    const { i, camera } = setup();
    i.open('photo', camera);
    expect(i.distance).toBeCloseTo(0.35);
    i.zoom(-1e5);
    expect(i.distance).toBeCloseTo(0.35 / 2);
    i.zoom(1e5);
    expect(i.distance).toBeCloseTo(0.35 / 0.8);
  });
  it('a hátlap csak megfordítva, rövid idő után számít elolvasottnak', () => {
    const { i, camera } = setup();
    i.open('photo', camera);
    expect(i.update(5)).toBeUndefined();
    i.rotate(Math.PI / INSPECT.dragSpeed, 0);
    expect(i.update(INSPECT.readTime / 2)).toBeUndefined();
    expect(i.update(INSPECT.readTime)).toBe('photo');
    expect(i.update(1)).toBeUndefined();
  });
  it('újranyitáskor az előlap látszik', () => {
    const { i, camera } = setup();
    i.open('photo', camera);
    i.rotate(Math.PI / INSPECT.dragSpeed, 0);
    i.close();
    expect(i.active).toBeUndefined();
    i.open('photo', camera);
    expect(i.update(5)).toBeUndefined();
  });
});

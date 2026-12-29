import { Light, Mesh, PointLight, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { COAL_PRINTS, DOOR, ATTIC, EVICTION as E, FALLEN_CHAIR, FIGURES, HIDING, HUNTER as H, HUNT_TRIAL, PLACEMENTS, PLAYER } from '../../src/config';
import { PlayerController } from '../../src/player/PlayerController';
import type { HuntStage } from '../../src/sequences/HuntStage';
import { Visit } from '../../src/sequences/Visit';
import { initialChapter3 } from '../../src/story/chapter3/machine';
import { Eviction } from '../../src/sequences/Eviction';
import { Intruder } from '../../src/sequences/Intruder';
import { StandIn } from '../../src/world/characters/loadFigure';
import { createCloset } from '../../src/sequences/HuntStage';
import { retrace } from '../../src/sequences/coalTrail';
import { Floor } from '../../src/world/characters/navigate';
import { COAL_STANDS, CoalPrints } from '../../src/world/Footprints';
import { roomAt } from '../../src/world/rooms';
import { World } from '../../src/world/World';

const DT = 1 / 20, STILL = { forward: 0, right: 0, fast: false, crouch: false };

/** Valódi ház, valódi ajtók, az alak helyén doboz. */
function night(x: number, z: number, hidden = false, y = 0) {
  const world = new World(), player = new PlayerController(world.colliders), eye = new Vector3(), played: string[] = [];
  world.restoreLamps(HUNT_TRIAL.lamps);
  let caught = 0, isHidden = hidden, input = { ...STILL }, yaw = 0;
  player.teleport(x, z, y);
  player.held = hidden;
  const who = new StandIn([0.6, 1.8, 0.4], FIGURES.masked);
  const intruder = new Intruder({
    world, player, eye, audio: { play: (id) => { played.push(id); }, hush: () => {} }, phone: () => false, hidden: () => isHidden, steady: () => true, climbing: () => false, raiseChair: () => world.props.chair.raise(),
    switchLamp: (room) => world.toggleLamp(room), breathHeard: () => {}, caught: () => { caught++; player.teleport(E.at.x, E.at.z); },
  }, who);
  intruder.enter(1);
  const step = () => { world.update(DT, player, input, yaw); eye.set(player.position.x, player.eyeY, player.position.z); intruder.update(DT); };
  return {
    world, player, intruder, who, played, step, caught: () => caught, hide: (on: boolean) => { isHidden = on; player.held = on; },
    go: (to: number, more: Partial<typeof STILL>) => { yaw = to; input = { ...STILL, ...more }; },
    run: (seconds: number, done: () => boolean = () => false) => { let t = 0; for (; t < seconds && !done(); t += DT) step(); return t; },
  };
}
const angle = (n: ReturnType<typeof night>, id: string) => n.world.doors.find((d) => d.id === id)!.angle;

describe('az alak a házban', () => {
  it('végigjárja, lekapcsolja a villanyokat, becsukja maga után az ajtókat, és lemegy', () => {
    const n = night(HIDING.inside.x, HIDING.inside.z, true);
    let front = 0;
    const time = n.run(H.limit, () => { front = Math.max(front, angle(n, 'front')); return n.intruder.hunter.state === 'gone'; });
    expect(time).toBeLessThan(H.limit);
    expect(n.world.litLamps()).toEqual(['pantry']);
    expect(front).toBeCloseTo((DOOR.openAngleDeg * Math.PI) / 180);
    n.run(2);
    for (const id of ['hall-living', 'hall-bedroom', 'hall-kitchen', 'bath', 'kitchen-pantry']) expect(angle(n, id), id).toBe(0);
    expect(n.caught()).toBe(0);
    // Papa széke felállítva, az ő terítékénél.
    const chair = n.world.props.chair.object.position, seat = PLACEMENTS.settingAntal;
    expect(chair.x).toBeCloseTo(FALLEN_CHAIR.slide[3].x);
    expect(chair.z).toBeCloseTo(seat.z);
    expect(seat.x - chair.x).toBeGreaterThan(0.4);
    // Szénporos nyomai a pinceajtónál kezdődnek, befelé tartanak, és minden helyiségbe elvezetnek.
    const { prints } = n.world.coalPrints;
    expect(Math.hypot(prints[0]!.x - 4, prints[0]!.z)).toBeLessThan(1.1);
    expect(Math.cos(prints[0]!.yaw)).toBeLessThan(-0.9);
    expect(new Set(prints.map((p) => roomAt(p.x, p.z)))).toEqual(new Set(['pantry', 'kitchen', 'hall', 'living', 'bedroom', 'bath']));
    expect(prints.length).toBeLessThan(COAL_PRINTS.max);
    // Ahol sokáig állt, az a szekrényből kilépőnek is azonnal látszik.
    for (const id of COAL_STANDS) expect(n.world.coalPrints.has(id), id).toBe(true);
    expect(n.played.filter((id) => id === 'mask_in').length).toBeGreaterThan(15);
  });
  it('aki a nappali sarkában áll, azt kiteszi, és utána lemegy', () => {
    const n = night(0.9, 4.2);
    n.run(120, () => n.caught() > 0);
    expect(n.caught()).toBe(1);
    n.run(60, () => n.intruder.hunter.state === 'gone');
    expect(n.intruder.hunter.state).toBe('gone');
  });
  it('a gyors lépésre megáll és elhallgat, a guggolva járásra nem', () => {
    const rush = night(6, 8);
    rush.go(0, { forward: 1, fast: true });
    const heard = rush.run(12, () => rush.intruder.hunter.state === 'listen');
    expect(heard).toBeLessThan(12);
    const quiet = night(10.5, 7.5);
    quiet.go(Math.PI / 2, { forward: 1, crouch: true });
    quiet.run(8, () => quiet.intruder.hunter.state !== 'walk');
    expect(quiet.intruder.hunter.state).toBe('walk');
  });
  it('akárhol áll a játékos, az alak nem akad el', () => {
    for (const [x, z] of [[6, 6.5], [5.4, 6.5], [6, 4.4], [7.5, 6.5], [6, 3.4], [8.5, 2], [9.6, 2], [5.5, 1.5], [4.5, 1.8], [2.6, 7.2]] as const) {
      const n = night(x, z);
      n.run(H.limit, () => n.intruder.hunter.state === 'gone');
      expect(n.intruder.hunter.state, `${x}, ${z}`).toBe('gone');
    }
  }, 40_000);
  it('a padláson a kéménynél guggoló Danit nem látja meg, aki a nyílásnál áll, azt igen; a teste a nyílásban emelkedik fel', () => {
    for (const [x, z, crouch, found] of [[0.6, 5.6, true, false], [3, 4.6, false, true]] as const) {
      const n = night(x, z, false, ATTIC.rise);
      n.go(0, { crouch });
      let top = -9, at = 0, seen = false;
      n.run(H.limit, () => { if (n.who.eye.y > top && n.intruder.shown) { top = n.who.eye.y; at = n.who.object.position.x; } seen ||= n.intruder.hunter.alarm > 0; return n.intruder.hunter.state === 'gone'; });
      expect(n.intruder.hunter.state).toBe('gone');
      expect(seen, `${x}`).toBe(found);
      expect(n.caught()).toBe(0);
      expect(at).toBeCloseTo(6, 0);
      expect(top).toBeGreaterThan(ATTIC.rise + 0.55);
      expect(top).toBeLessThan(ATTIC.rise + 1);
    }
  }, 30_000);
  it('a lámpája akkor is a jelenetben marad, amikor nincs itt: különben minden árnyaló újrafordulna', () => {
    const n = night(6, 8), lights = () => { let count = 0; n.who.object.traverseVisible((o) => { if (o instanceof Light && o.layers.isEnabled(0)) count++; }); return count; };
    n.who.object.add(new PointLight());
    const before = lights();
    expect(before).toBeGreaterThan(0);
    n.intruder.leave();
    expect(n.intruder.shown).toBe(false);
    expect(lights()).toBe(before);
    expect(n.who.object.children.some((o) => o instanceof Mesh && o.layers.isEnabled(0))).toBe(false);
  });
  it('a Dani által bezárt bejáratot is kinyitja', () => {
    const n = night(HIDING.inside.x, HIDING.inside.z, true), front = n.world.doors.find((d) => d.id === 'front')!;
    front.bolted = true;
    n.run(H.limit, () => front.isOpen);
    expect(front.isOpen).toBe(true);
    expect(n.played).toContain('lock_turn');
  });
  it('a zuhanyzóban elbújtat nem látja meg, a szekrény nélkül is megúszható', () => {
    const n = night(11.45, 3.38);
    n.go(0, { crouch: true });
    n.run(H.limit, () => n.intruder.hunter.state === 'gone' || n.caught() > 0);
    expect(n.caught()).toBe(0);
    expect(n.intruder.hunter.state).toBe('gone');
  });
  it('akit a zuhanyzóban meglát, azt onnan is kiteszi', () => {
    const n = night(11.2, 3.5);
    n.who.place(10.3, 2.9, 1);
    n.intruder.hunter.leg = H.route.findIndex((s) => s.room === 'bath' && s.act === undefined);
    n.run(30, () => n.caught() > 0);
    expect(n.caught()).toBe(1);
  });
  it('mielőtt kiteszi, Dani szeme elé emeli a lámpát, és addig meg sem mozdul, amíg elvakítja', () => {
    const n = night(6, 7.4);
    n.who.place(6, 6.3, 0);
    let raisedFor = 0;
    n.run(10, () => { if (n.who.dazzle > 0) raisedFor += DT; return n.caught() > 0; });
    expect(n.caught()).toBe(1);
    expect(raisedFor).toBeGreaterThan(0.4);
    expect(raisedFor).toBeLessThan(0.9);
    const { x, z, yaw } = n.who.walk;
    n.run(0.4);
    expect(n.who.dazzle).toBe(1);
    expect(n.who.walk.yaw).toBeCloseTo(yaw, 1);
    expect(Math.hypot(n.who.walk.x - x, n.who.walk.z - z)).toBeLessThan(0.1);
    n.run(1);
    expect(n.who.dazzle).toBe(0);
  });
  it('a kikerüléshez nem megy át a játékoson', () => {
    const n = night(6, 5.5);
    let nearest = Infinity;
    n.run(40, () => { nearest = Math.min(nearest, Math.hypot(n.who.walk.x - n.player.position.x, n.who.walk.z - n.player.position.z)); return n.caught() > 0; });
    expect(nearest).toBeGreaterThan(0.45);
  });
});

describe('kidobás', () => {
  const play = (steady: boolean) => {
    const e = new Eviction(), events: [string, number][] = [];
    let white = 0, black = 0, frozen = 0;
    e.start();
    for (let t = 0; t < 20; t += DT) { e.update(DT, steady, (id) => events.push([id, t])); white = Math.max(white, e.white); black = Math.max(black, e.black); if (e.frozen) frozen = t; }
    return { events, white, black, frozen, active: e.active };
  };
  it('elvakít, kitesz, becsapja az ajtót, és 10 mp múlva visszanyitja', () => {
    const { events, white, black, active } = play(false);
    expect(events.map(([id]) => id)).toEqual(['out', 'slam', 'unlock']);
    expect(events[2]![1] - events[1]![1]).toBeCloseTo(10, 0);
    expect(white).toBe(1);
    expect(black).toBe(1);
    expect(active).toBe(false);
  });
  it('a fehér közvetlenül feketébe megy át, a ház közben nem villan be', () => {
    const e = new Eviction();
    e.start();
    for (let t = 0; t < E.out; t += DT) { e.update(DT, false, () => {}); if (t > E.white + DT) expect(Math.max(e.white, e.black)).toBe(1); }
    expect(e.white).toBe(0);
  });
  it('villódzáscsökkentéssel nincs fehér kép', () => {
    const { white, black } = play(true);
    expect(white).toBe(0);
    expect(black).toBe(1);
  });
  it('zárva a bejárat nem nyílik, visszanyitva igen', () => {
    const door = new World().doors.find((d) => d.id === 'front')!;
    door.bolted = true;
    expect(door.toggle()).toBe(false);
    door.bolted = false;
    expect(door.toggle()).toBe(true);
  });
  it('a szekrényből a szoba felé lehet kilépni', () => {
    const { player, world } = night(HIDING.outside.x, HIDING.outside.z), from = player.position.clone();
    player.step(0.2, STILL, 0);
    expect(player.position.distanceTo(from)).toBeLessThan(0.02);
    expect(world.solid.overlaps(player.position)).toBe(false);
    expect(PLAYER.eyeHeight).toBeGreaterThan(HIDING.eye.y);
  });
});

describe('a szekrény belseje és a szénporos nyomok', () => {
  it('a szekrényből csak a résen át látni ki, akármerre néz Dani', () => {
    const closet = createCloset(), ray = new Raycaster(), { eye, lean, closet: box, yaw } = HIDING;
    closet.updateMatrixWorld();
    for (const turn of [-yaw, 0, yaw]) for (let a = -100; a <= 100; a += 2.5) for (const up of [-1, -0.4, 0, 0.4, 1]) {
      const at = (a * Math.PI) / 180, from = new Vector3(eye.x - Math.sin(turn) * lean, eye.y, eye.z), dir = new Vector3(Math.sin(at), up, Math.cos(at)).normalize();
      ray.set(from, dir);
      // Hol metszi az irány az ajtólapok síkjait.
      const x = from.x - eye.x + (dir.x / dir.z) * box.ahead, open = dir.z > 0 && Math.abs(x) < box.gap / 2;
      if (!open) expect(ray.intersectObject(closet).length, `${a}° ${up}`).toBeGreaterThan(0);
    }
    ray.set(new Vector3(eye.x, eye.y, eye.z), new Vector3(0, 0, 1));
    expect(ray.intersectObject(closet)).toEqual([]);
  });
  it('betöltéskor a körútja nyomai fekszenek a padlón, csak a házban', () => {
    const prints = new CoalPrints();
    retrace(prints, new Floor());
    expect(prints.count).toBeGreaterThan(60);
    expect(prints.count).toBeLessThan(COAL_PRINTS.max);
    for (const p of prints.prints) expect(roomAt(p.x, p.z)).not.toBe('outside');
    const last = prints.prints.at(-1 - 2 * Object.values(COAL_PRINTS.stands).reduce((n, s) => n + s.feet.length, 0))!;
    expect(Math.hypot(last.x - 4, last.z)).toBeLessThan(1);
    expect(COAL_STANDS.every((id) => prints.has(id))).toBe(true);
    prints.clear();
    expect(prints.count).toBe(0);
    expect(prints.has('coalGirl')).toBe(false);
  });
  it('ha a kiutasítás félbeszakította a körutat, a hiányzó nyomok akkor kerülnek a padlóra, amikor Dani nem látja', () => {
    const world = new World(), player = new PlayerController(world.colliders), eye = new Vector3(), story = { ...initialChapter3(), beat: 'open' as const };
    const visit = new Visit({ world, player, eye, hunt: {} as HuntStage, story: () => story, send: () => {}, say: () => {}, wind: () => {}, lampOff: () => {} });
    const look = (x: number, z: number) => { player.teleport(x, z); world.update(DT, player, STILL, 0); eye.set(x, player.eyeY, z); visit.update(DT); return COAL_STANDS.filter((id) => world.coalPrints.has(id)); };
    expect(look(6, 7)).toEqual(['coalGirl']);
    expect(look(6, 12)).toEqual(['coalGirl', 'coalFront']);
  });
  it('ahová a félbeszakadt körút nem ért el, oda a lépések is odavezetnek; kétszer nem kerül oda', () => {
    const prints = new CoalPrints(), { at, via, feet } = COAL_PRINTS.stands.coalGirl, near = (p: { x: number; z: number }) => prints.prints.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.6).length;
    prints.stand('coalGirl');
    expect(near(at)).toBeGreaterThanOrEqual(feet.length * 2);
    expect(prints.prints.some((q) => Math.hypot(q.x - via.x, q.z - via.z) < 0.9)).toBe(true);
    const { count } = prints;
    prints.stand('coalGirl');
    expect(prints.count).toBe(count);
  });
});

import { describe, expect, it } from 'vitest';
import { ATTIC, AUDIO, DOORS, KNOCK_TIMELINE, PLACEMENTS, RUMBLE } from '../../src/config';
import { cutoffBetween, fromBelow, silentOutside } from '../../src/audio/Occlusion';
import { type PlayOptions, SoundDirector, type SoundOutput } from '../../src/audio/SoundDirector';
import { SOUNDS, type SoundGroup, type SoundId } from '../../src/audio/soundbank';
import { StoryRunner } from '../../src/core/StoryRunner';
import { PlayerController } from '../../src/player/PlayerController';
import type { SequenceEffect } from '../../src/sequences/Sequencer';
import { initialStory } from '../../src/story/StoryMachine';
import { roomAt } from '../../src/world/rooms';
import { World } from '../../src/world/World';

const WALK = { forward: 1, right: 0, fast: false, crouch: false };
const door = (w: World, id: string) => w.doors.find((d) => d.id === id)!;

it('roomAt: helyiség vagy udvar', () => {
  expect(roomAt(4, 1.5)).toBe('pantry');
  expect(roomAt(6, 6)).toBe('hall');
  expect(roomAt(6, 12)).toBe('outside');
  expect(roomAt(-0.1, 5)).toBe('outside');
});

describe('hangtompítás', () => {
  const { clearCutoff, openDoorCutoff, occludedCutoff } = AUDIO;
  const radio = PLACEMENTS.radio, knock = PLACEMENTS.knockSource;
  it('egy helyiségben tiszta, a bútor sem tompít', () => {
    const w = new World();
    expect(cutoffBetween(w, 2.6, 7, radio.x, radio.z)).toBe(clearCutoff);
    expect(cutoffBetween(w, 4, 2.5, knock.x, knock.z)).toBe(clearCutoff);
  });
  it('fal és csukott ajtó mögül 900 Hz', () => {
    const w = new World();
    expect(cutoffBetween(w, 7, 2, knock.x, knock.z)).toBe(occludedCutoff);
    expect(cutoffBetween(w, 6, 12, radio.x, radio.z)).toBe(occludedCutoff);
  });
  it('az udvarra a ház hangjai nem szűrődnek ki, a külső ajtó és a kinti hang hallatszik', () => {
    for (const [x, z] of [[6, 12], [-3, 1.5], [6, -2], [14, 5]] as const) {
      expect(silentOutside(x, z, radio.x, radio.z)).toBe(true);
      expect(silentOutside(x, z, knock.x, knock.z)).toBe(true);
      for (const d of DOORS.filter((d) => ['front', 'back'].includes(d.id))) expect(silentOutside(x, z, d.x, d.z)).toBe(false);
      expect(silentOutside(x, z, 10, 13)).toBe(false);
    }
    // A belső ajtók két helyiség határán állnak: kint azok sem szólnak, bent viszont minden.
    for (const d of DOORS.filter((d) => d.id.startsWith('hall-'))) expect(silentOutside(6, 12, d.x, d.z)).toBe(true);
    expect(silentOutside(6, 7, radio.x, radio.z)).toBe(false);
  });
  it('a padlásról a ház hangjai a deszkák alól szólnak, a padláséi a helyükről', () => {
    const up = { x: 5, y: ATTIC.rise + 1.6, z: 4.5 };
    expect(fromBelow(up, { x: 6, y: 1, z: 3 })).toBe(true);
    expect(fromBelow(up, { x: 2, y: ATTIC.rise + 1, z: 3 })).toBe(false);
    expect(fromBelow({ x: 6, y: 1.6, z: 6 }, { x: 4, y: 1, z: 1 })).toBe(false);
  });
  it('nyitott ajtón át 4000 Hz, az ajtónyílással szemben tiszta', () => {
    const w = new World();
    door(w, 'kitchen-pantry').setOpen();
    expect(cutoffBetween(w, 8, 3.6, knock.x, knock.z)).toBe(openDoorCutoff);
    expect(cutoffBetween(w, 7, 1.5, knock.x, knock.z)).toBe(clearCutoff);
  });
  it('több nyitott ajtón át is eljut, de egy csukott megszakítja', () => {
    const w = new World();
    door(w, 'kitchen-pantry').setOpen();
    expect(cutoffBetween(w, 6, 8, knock.x, knock.z)).toBe(occludedCutoff);
    door(w, 'hall-kitchen').setOpen();
    expect(cutoffBetween(w, 6, 8, knock.x, knock.z)).toBe(openDoorCutoff);
  });
});

it('a csepegést a föld alatti visszhang nem ismétli, a lépéseket igen', () => {
  expect(SOUNDS.drip.group).toBe('dry');
  expect(SOUNDS.steps_mud.group).toBe('sfx');
});

describe('jelenetek hangjelei', () => {
  const run = (beat: 'rumble' | 'knock', seconds: number) => {
    const at: [number, SequenceEffect][] = [];
    let time = 0;
    const story = new StoryRunner({ say() {}, save() {}, setRadio() {}, hintSound() {}, effect: (e) => at.push([time, e]) });
    story.start({ ...initialStory(), beat });
    for (; time < seconds; time += 0.01) story.update(0.01);
    return at;
  };
  it('a koppanás-jelenet a megadott időpontokban zajlik', () => {
    const T = KNOCK_TIMELINE;
    const want: [number, SequenceEffect][] = [
      [T.radioCrackle, 'radioCrackle'], [T.radioOff, 'radioOff'], [T.ambientDuck, 'ambientDuck'], [T.silence, 'silence'],
      [T.firstKnocks, 'firstKnocks'], [T.secondKnocks, 'secondKnocks'], [T.dust, 'dust'], [T.ambientReturn, 'ambientReturn'],
    ];
    const got = run('knock', T.end + 1);
    expect(got.map(([, e]) => e)).toEqual(want.map(([, e]) => e));
    got.forEach(([t], i) => expect(Math.abs(t - want[i]![0])).toBeLessThan(0.03));
  });
  it('a döndülést követi a poharak csörgése', () =>
    expect(run('rumble', RUMBLE.duration - 0.1).map(([, e]) => e)).toEqual(['rumble', 'glassRattle']));
});

/** Feljegyzi, mit szólaltatna meg a hangmotor. */
class Recorder implements SoundOutput {
  played: [SoundId, PlayOptions][] = [];
  levels: Partial<Record<SoundGroup, number>> = {};
  loops: Partial<Record<SoundId, number>> = {};
  play(id: SoundId, options: PlayOptions = {}) { this.played.push([id, options]); }
  setGroup(group: SoundGroup, level: number) { this.levels[group] = level; }
  setLoop(id: SoundId, level: number) { this.loops[id] = level; }
  flutterRadio() {}
  names() { return this.played.map(([id]) => id); }
}
function scene(x: number, z: number) {
  const world = new World(), out = new Recorder();
  const player = new PlayerController(world.colliders);
  player.teleport(x, z);
  const director = new SoundDirector(world, player, out);
  const wait = (s: number, input = { ...WALK, forward: 0 }, yaw = 0) => {
    for (let t = 0; t < s; t += 1 / 60) { world.update(1 / 60, player, input, yaw); director.update(); }
  };
  return { world, out, player, director, wait };
}

describe('hangrendező', () => {
  it.each([['havon', 15, 14, 'steps_snow'], ['fapadlón', 6, 8, 'steps_wood'], ['csempén', 7, 3.5, 'steps_tile']] as const)(
    '%s a felületnek megfelelő lépéshang szól, lépésenként', (_n, x, z, id) => {
      const s = scene(x, z);
      s.wait(1.5, WALK);
      expect(new Set(s.out.names())).toEqual(new Set([id]));
      expect(Math.abs(s.out.played.length - s.player.strides)).toBeLessThanOrEqual(1);
    });
  it.each([['séta', false, 1.9, 2.4], ['futás', true, 2.4, 2.9]] as const)(
    'természetes ütem: %s közben a lépések száma másodpercenként', (_n, fast, min, max) => {
      const s = scene(6, 18);
      s.wait(0.5, { ...WALK, fast });
      const before = s.player.strides;
      s.wait(1.2, { ...WALK, fast });
      const rate = (s.player.strides - before) / 1.2;
      expect(rate).toBeGreaterThan(min);
      expect(rate).toBeLessThan(max);
    });
  it('a lépések hangmagassága kissé változik, így nem gépies', () => {
    const s = scene(6, 8);
    s.wait(2, WALK);
    const rates = s.out.played.map(([, o]) => o.rate!);
    expect(new Set(rates).size).toBeGreaterThan(1);
    for (const r of rates) expect(Math.abs(r - 1)).toBeLessThanOrEqual(AUDIO.stepRateSpread);
  });
  it('állva nincs lépéshang', () => {
    const s = scene(6, 8);
    s.wait(1);
    expect(s.out.played).toEqual([]);
  });
  it('az ajtó nyíláskor nyikorog, a becsukódás végén csapódik, a helyén szól', () => {
    const s = scene(6, 6);
    const d = door(s.world, 'hall-kitchen');
    d.toggle();
    s.wait(1.5);
    expect(s.out.names()).toEqual(['door_open']);
    expect(s.out.played[0]![1].at).toMatchObject({ x: 6, z: 4 });
    d.toggle();
    s.wait(0.3);
    expect(s.out.names()).toEqual(['door_open']);
    s.wait(1);
    expect(s.out.names()).toEqual(['door_open', 'door_close']);
  });
  it('betöltéskor a visszaállított ajtók némák', () => {
    const s = scene(6, 6);
    door(s.world, 'hall-kitchen').setOpen();
    s.director.sync();
    s.wait(0.5);
    expect(s.out.played).toEqual([]);
  });
  it('a házban a bent hallható szél szól, kint a kinti', () => {
    const inside = scene(6, 6), outside = scene(6, 14);
    inside.wait(0.1);
    outside.wait(0.1);
    expect([inside.out.loops.wind_in, inside.out.loops.wind_out]).toEqual([1, 0]);
    expect([outside.out.loops.wind_in, outside.out.loops.wind_out]).toEqual([0, 1]);
  });
  it('a három koppanás a padló alól, 0,9 mp-es ritmusban szól; másodszor erősebben, és a padló is dübörög', () => {
    const s = scene(6, 6);
    s.director.effect('firstKnocks');
    s.director.effect('secondKnocks');
    const of = (id: SoundId) => s.out.played.filter(([n]) => n === id).map(([, o]) => o);
    const [a, b, c, d] = of('knock_pipe');
    expect(of('knock_pipe')).toHaveLength(6);
    expect(of('knock_boom').map((o) => o.delay)).toEqual([0, 0.9, 1.8, 0, 0.9, 1.8]);
    expect(of('knock_boom').every((o) => o.at === PLACEMENTS.knockSource)).toBe(true);
    expect(of('glass_rattle')).toHaveLength(2);
    expect([a!.delay, b!.delay, c!.delay]).toEqual([0, 0.9, 1.8]);
    expect(a!.at).toMatchObject(PLACEMENTS.knockSource);
    expect(d!.volume!).toBeGreaterThan(a!.volume!);
    expect(d!.volume!).toBe(KNOCK_TIMELINE.secondKnockGain);
  });
  it('a jég reccsenése az ablaktól szól', () => {
    const s = scene(6, 6);
    s.director.effect('iceCrack');
    expect(s.out.played[0]![0]).toBe('ice_crack');
    expect(s.out.played[0]![1].at).toMatchObject({ x: 2.5, z: 9 });
  });
  it('a jelenetben elhallgat a rádió és a környezet, a végén csak a környezet tér vissza', () => {
    const s = scene(6, 6);
    s.director.setRadio(true);
    expect(s.out.levels.radio).toBe(1);
    for (const e of ['radioCrackle', 'radioOff', 'ambientDuck'] as const) s.director.effect(e);
    expect(s.out.levels).toMatchObject({ radio: 0, ambient: 0.3 });
    s.director.effect('silence');
    expect(s.out.levels.ambient).toBe(0);
    expect(s.out.names()).toEqual(['breath']);
    s.director.effect('ambientReturn');
    expect(s.out.levels).toMatchObject({ radio: 0, ambient: 1 });
  });
  it('az illesztés zúgása a közeledéssel erősödik, távol és a végén néma', () => {
    const s = scene(6, 6);
    const heard = [0, 0.4, 1, 0].map((score) => { s.director.alignHum(score); return s.out.loops['align_hum']!; });
    expect(heard[0]).toBe(0);
    expect(heard[1]).toBeGreaterThan(0);
    expect(heard[2]).toBeGreaterThan(heard[1]!);
    expect(heard[3]).toBe(0);
  });
  it('a segítő hang a hiányzó nyom helyéről szól', () => {
    const s = scene(6, 6);
    s.director.hintSound('backDoor');
    expect(s.out.played[0]![1].at).toMatchObject({ x: 7, z: 0 });
    s.director.hintSound('familyPhoto');
    expect(s.out.played[1]![1].at).toMatchObject({ x: 4.93, z: 8 });
  });
});

it('minden hangnak van hangereje, a térbelieknek hatótávolsága is', () => {
  for (const [id, def] of Object.entries(SOUNDS)) {
    const level = AUDIO.levels[id as SoundId];
    expect(level.volume, id).toBeGreaterThan(0);
    if (def.spatial) expect(level, id).toHaveProperty('refDistance');
  }
});

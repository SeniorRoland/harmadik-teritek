import { Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import SPEC from '../../docs/SPEC-4.md?raw';
import { CHAPTER4 as C, GROUND, MINE as M, PHYSICS } from '../../src/config';
import { parseSave } from '../../src/core/Save';
import { type CapsuleCollider, resolveAll } from '../../src/player/CapsuleCollider';
import { PlayerController } from '../../src/player/PlayerController';
import { initialChapter2 } from '../../src/story/chapter2/machine';
import { initialChapter3 } from '../../src/story/chapter3/machine';
import { clueLog4, hintOf4 } from '../../src/story/chapter4/clues';
import { initialChapter4, reduceChapter4, resumeChapter4 } from '../../src/story/chapter4/machine';
import { TEXTS4 } from '../../src/story/chapter4/texts.hu';
import type { Story4Command, Story4Event, Story4State } from '../../src/story/chapter4/types';
import { initialStory } from '../../src/story/StoryMachine';
import { Mine } from '../../src/world/mine/Mine';
import { COMPRESSOR_ROOM, CONTAINER_ROOM, DISPATCH_ROOM, mineFloor, mineRoad, mineRoom, mineSnow, PLANT_ROOM } from '../../src/world/mine/plan';
import { MINE_MODELS, TAG_BOARD } from '../../src/world/mine/pieces';
import { Surfaces } from '../../src/world/surfaces';

function runner(from: Story4State = initialChapter4()) {
  const first = resumeChapter4(from), log: Story4Command[] = [...first.commands];
  const r = {
    state: first.state, log,
    send(...events: Story4Event[]) { for (const e of events) { const x = reduceChapter4(r.state, e); r.state = x.state; log.push(...x.commands); } return r; },
    wait(s: number, talking = false) { for (let i = 0; i < s * 10; i++) r.send({ type: 'tick', dt: 0.1, talking }); return r; },
    said: () => log.flatMap((c) => (c.type === 'say' ? [c.textId] : [])),
    saves: () => log.filter((c) => c.type === 'save').length,
  };
  return r;
}
const inPlant = () => runner().send({ type: 'yard:entered' }, { type: 'plant:entered' });

describe('4. fejezet: a váz', () => {
  it('a 3. fejezet nyomaival indul, a menüből a kötelezőkkel, jelzők nélkül', () => {
    const before = { ...initialChapter3(), clues: ['table', 'glasses'] as ('table' | 'glasses')[], asked: ['m.when'], playSeconds: 1800 };
    expect(initialChapter4(before)).toMatchObject({ chapter: 4, beat: 'road', clues: ['table', 'glasses'], asked: ['m.when'], playSeconds: 1800, flags: {} });
    expect(initialChapter4().clues).toEqual(expect.arrayContaining(['papers', 'diary', 'glasses']));
  });
  it('az erdei úton két mondat hangzik el; betöltés után nem újra', () => {
    const r = runner().wait(C.thinkLine + 1);
    expect(r.said()).toEqual(['road.start', 'road.think']);
    expect(runner(r.state).wait(20).said()).toEqual([]);
  });
  it('kapu, udvar, üzemépület: a lépések sorban jönnek, és mindegyik ment', () => {
    const r = runner(), before = r.saves();
    expect(r.send({ type: 'yard:entered' }).state.beat).toBe('yard');
    expect(r.send({ type: 'yard:entered' }, { type: 'plant:entered' }).state.beat).toBe('lamps');
    expect(r.send({ type: 'yard:entered' }).state.beat).toBe('lamps');
    expect(r.saves()).toBe(before + 2);
    expect(r.said()).toEqual(['yard.first']);
  });
  it('a kapunál csak bentről szól, az aknánál mindig, a látnivalókról egyszer', () => {
    expect(runner().send({ type: 'gate:tried' }).said()).toEqual([]);
    const r = inPlant().send({ type: 'gate:tried' }, { type: 'shaft:tried' }, { type: 'sight', id: 'helmets' }, { type: 'sight', id: 'helmets' }, { type: 'sight', id: 'seal' });
    expect(r.said()).toEqual(['yard.first', 'yard.back', 'shaft.closed', 'lamps.first', 'dispatch.seal']);
  });
  it('elakadásnál a lépés súgója szól, és később a naplóban is ott van', () => {
    expect(runner().wait(C.hintSay + 1).said()).toContain('hint.road');
    const r = runner().send({ type: 'yard:entered' }).wait(C.hintSay + 1);
    expect(r.said()).toContain('hint.keyHook');
    expect(clueLog4(r.state).hint).toBeUndefined();
    expect(clueLog4(r.wait(C.hintNotebook - C.hintSay).state).hint).toBe('hint.keyHook');
    expect(hintOf4(inPlant().state)).toBe('hint.keyHook');
  });
  it('átmeneti vég: csak a lopakodás után, beszéd közben nem; aki előbb téved a kompresszorházba, az tovább játszhat', () => {
    expect(inPlant().send({ type: 'compressor', inside: true }).wait(60).state.beat).toBe('lamps');
    const r = runner({ ...initialChapter4(), beat: 'chase' }).send({ type: 'compressor', inside: true }).wait(30, true);
    expect(r.state.beat).toBe('signal');
    expect(r.wait(C.signalStay + 0.5).state.beat).toBe('end');
  });
});

describe('4. fejezet: szövegek és mentés', () => {
  it('minden szöveg szó szerint a specifikációé', () => {
    const rows = new Map(SPEC.split(/\r?\n/).flatMap((l) => { const m = /^\| `([\w.]+)`(?: \*\([^|]*\)\*)? \| (?:(?:Diszpécser|Rácz Ottó|Antal|Gábor|Dani)(?: \*\([^|]*\)\*)? \| )?(.*?) \|(?:.*\|)?$/.exec(l); return m ? [[m[1]!, m[2]!.replaceAll('<br>', '\n')] as const] : []; }));
    const signs = ['gate.sign', 'key.label', 'key.note', 'lampBook.back', 'caption.pumps', 'caption.signal', 'caption.crash', 'cassette.label'];
    for (const id of signs.slice(1)) expect(SPEC).toContain(TEXTS4[id]!.replace('\n', ' · '));
    for (const [id, text] of Object.entries(TEXTS4)) if (!signs.includes(id)) expect(rows.get(id), id).toBe(text);
    expect(SPEC).toContain(`„${TEXTS4['gate.sign']!.replace('\n', ' · ')}”`);
  });
  it('minden elhangzó mondat megvan', () => {
    const r = inPlant().send({ type: 'gate:tried' }, { type: 'shaft:tried' }, ...(['plow', 'helmets', 'seal'] as const).map((id) => ({ type: 'sight', id }) as const));
    for (const id of [...r.said(), ...runner().wait(C.hintSay + 1).said(), 'hint.keyHook']) expect(TEXTS4[id], id).toBeTruthy();
  });
  it('a 4. fejezet mentése betöltődik, és az előzőeké is', () => {
    const player = { x: 280, y: GROUND.level, z: 3, yaw: 0, pitch: 0 }, at = { player, openDoors: ['mine-front'], savedAt: '2026-12-29T10:00:00Z' };
    const stories = [initialStory(), initialChapter2(), initialChapter3(), inPlant().state];
    stories.forEach((story, i) => expect(parseSave(JSON.stringify({ version: i + 1, chapter: i + 1, story, ...at })), `${i + 1}. fejezet`).toMatchObject({ chapter: i + 1, story: { beat: story.beat } }));
    expect(parseSave(JSON.stringify({ version: 4, chapter: 4, story: { ...inPlant().state, beat: 'attic' }, ...at }))).toBeNull();
    expect(parseSave(JSON.stringify({ version: 4, chapter: 4, story: initialChapter3(), ...at }))).toBeNull();
  });
});

describe('az üzem alaprajza', () => {
  let mine: Mine, solid: CapsuleCollider[];
  beforeAll(() => { mine = new Mine(new Surfaces()); solid = [mine.solid]; });
  const feet = new Vector3();
  const free = (x: number, z: number, y: number) => { feet.set(x, y, z); resolveAll(solid, feet); return Math.hypot(feet.x - x, feet.z - z) < 0.02 && Math.abs(feet.y - y) < 0.1; };
  /** A játékos valódi mozgatójával végigmegy a pontokon, csukott ajtók nélkül; ahol elakad, azt adja vissza. */
  function walk(from: readonly [number, number, number], ...path: readonly (readonly [number, number])[]): { at?: string; y: number } {
    const player = new PlayerController(solid), { position: p } = player;
    player.teleport(...from);
    for (const [x, z] of path) for (let i = 0; Math.hypot(x - p.x, z - p.z) > 0.12; i++) {
      if (i > 6000) return { at: `${x}; ${z} helyett ${p.x.toFixed(2)}; ${p.z.toFixed(2)}`, y: p.y };
      player.step(PHYSICS.maxStep, { forward: 1, right: 0, fast: false, crouch: false }, Math.atan2(p.x - x, p.z - z));
    }
    return { y: p.y };
  }

  it('a helyek a saját helyiségükben vannak, és van ott hely állni', () => {
    const { yard, lamps, dispatch, office, signal } = C.places;
    for (const [p, room] of [[yard, undefined], [lamps, PLANT_ROOM], [dispatch, DISPATCH_ROOM], [office, CONTAINER_ROOM], [signal, COMPRESSOR_ROOM]] as const) {
      const y = mineFloor(p.x, p.z, 'y' in p ? p.y : 0);
      expect(mineRoom(p.x, p.z, y)).toBe(room);
      expect(free(p.x, p.z, y), `${p.x}; ${p.z}`).toBe(true);
    }
  });
  it('az út végig járható a kapuig, és onnan minden épületbe be lehet menni', () => {
    const { start } = C, road: [number, number][] = [];
    for (let x = start.x + 2; x < M.gate.x + 3; x += 2) road.push([x, mineRoad(x)]);
    expect(walk([start.x, start.z, GROUND.level], ...road).at).toBeUndefined();
    for (const d of M.doors.filter((d) => d.outside)) {
      const s = d.outside! * 0.9, inside: [number, number] = d.wall === 'x' ? [d.x, d.z - s] : [d.x - s, d.z], outside: [number, number] = d.wall === 'x' ? [d.x, d.z + s] : [d.x + s, d.z];
      expect(walk([M.gate.x + 4, M.gate.z, GROUND.level], d.wall === 'x' ? [d.x, 3] : [313, 2], outside, inside).at, d.id).toBeUndefined();
    }
  });
  it('a lépcsőn fel lehet menni a diszpécserszobába, és vissza', () => {
    const up = walk([288.55, -11.4, 0], [288.55, -16.9], [290.2, -17.07], [296.05, -17.07], [296.05, -15.4]);
    expect(up.at).toBeUndefined();
    expect(up.y).toBeCloseTo(M.plant.upper, 1);
    expect(walk([296.05, -15.4, M.plant.upper], [296.05, -17.07], [289.6, -17.07], [288.55, -12]).y).toBeCloseTo(0, 1);
  });
  it('a lámpakamrába és az őrszobába is be lehet menni', () => {
    expect(walk([288.55, -11.4, 0], [288.4, -15.5], [285.6, -15.5], [285.2, -13]).at).toBeUndefined();
    expect(walk([288.55, -11.4, 0], [289.4, -12.5], [291.4, -12.7]).at).toBeUndefined();
  });
  it('az úton végig alacsony a hó, a gerincen magasabb, és sehol nem süllyed a talaj alá', () => {
    for (let x = 187; x < 272; x += 1.7) {
      expect(mineSnow(x, mineRoad(x)), String(x)).toBeLessThan(0.12);
      for (const d of [-6, -M.road.ridge, 0, M.road.ridge, 6]) expect(mineSnow(x, mineRoad(x) + d)).toBeGreaterThan(0);
    }
  });
  it('a bilétatáblán harminc kampó van; a két halotté és a lefestett az üres', () => {
    const { columns, rows, from, ribbons, painted } = TAG_BOARD;
    expect(columns * rows).toBe(30);
    expect(ribbons.map((i) => from + i)).toEqual([309, 322]);
    expect(from + painted).toBe(317);
  });
  it('a négy modell mind bent, illetve kint a helyén van', () => {
    expect(MINE_MODELS.mineCart.every(({ x, z }) => mineRoom(x, z, 0) === undefined)).toBe(true);
    expect(MINE_MODELS.tapeRecorder.every(({ x, y, z }) => mineRoom(x, z, y) === DISPATCH_ROOM)).toBe(true);
  });
});

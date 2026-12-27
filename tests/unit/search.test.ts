import { describe, expect, it } from 'vitest';
import { CHAPTER2 as C, CHARACTER, FOOTPRINTS, MEASURE as M, YARD_OBJECTS } from '../../src/config';
import { nearestPrint, PrintMeasure } from '../../src/interact/PrintMeasure';
import { SEARCH } from '../../src/story/chapter2/scenes';
import { clueLog2, hintOf } from '../../src/story/chapter2/clues';
import { initialChapter2, reduceChapter2, resumeChapter2 } from '../../src/story/chapter2/machine';
import { TEXTS2 } from '../../src/story/chapter2/texts.hu';
import type { Story2Event, Story2State } from '../../src/story/chapter2/types';
import { arrivalPrints, WalkPrints } from '../../src/world/Footprints';
import { houseLayout, yardLayout } from '../../src/world/layout';
import { thingTargets } from '../../src/world/propLayout';
import { World } from '../../src/world/World';
import { Interactor } from '../../src/interact/Interactor';

const searching = (more: Partial<Story2State> = {}): Story2State => ({ ...initialChapter2(), beat: 'search', clues: ['phoneCall'], flags: { arrived: true, coat: true }, asked: ['m.go'], ...more });
const send = (state: Story2State, ...events: Story2Event[]) => events.reduce((r, e) => { const x = reduceChapter2(r.state, e); return { state: x.state, commands: [...r.commands, ...x.commands] }; }, { state, commands: [] as { type: string; textId?: string }[] });

describe('keresés: történet', () => {
  it('a súgó előbb a fáskamrát, utána a kutat, végül a mérést ajánlja', () => {
    expect(hintOf(searching({ flags: { coat: false } }))).toBe('hint.coat');
    expect(hintOf(searching())).toBe('hint.woodshed');
    expect(hintOf(searching({ clues: ['woodshed'] }))).toBe('hint.well');
    expect(hintOf(searching({ clues: ['well'] }))).toBe('hint.woodshed');
    expect(hintOf(searching({ clues: ['woodshed', 'well'] }))).toBe('hint.bootPrint');
    expect(hintOf(searching({ clues: ['woodshed', 'well', 'bootPrint'] }))).toBeUndefined();
  });
  it('mérésenként egyszer szól: az első mindig a csorbát mondja ki, a második hasonlít', () => {
    for (const [a, b] of [['old', 'marci'], ['marci', 'old']] as const) {
      const first = send(searching(), { type: 'print:measured', print: a });
      expect(first.commands).toContainEqual({ type: 'say', textId: 'measure.old' });
      expect(first.commands).toContainEqual({ type: 'save' });
      const second = send(first.state, { type: 'print:measured', print: b });
      expect(second.commands).toContainEqual({ type: 'say', textId: 'measure.marci' });
      expect(second.state.clues).not.toContain('bootPrint');
      expect(send(second.state, { type: 'print:measured', print: b }).commands).toEqual([]);
    }
  });
  it('Dani saját nyoma csak visszajelzés', () => {
    const r = send(searching(), { type: 'print:measured', print: 'own' });
    expect(r.commands).toContainEqual({ type: 'say', textId: 'measure.own' });
    expect(r.state.clues).toEqual(['phoneCall']);
  });
  it('ha a két mérés után, az összevetés előtt lép ki, az egyiket újra elvégezheti', () => {
    const both = send(searching(), { type: 'print:measured', print: 'old' }, { type: 'print:measured', print: 'marci' }).state;
    const again = resumeChapter2(both).state;
    expect(again.flags).toMatchObject({ measuredOld: true, measuredMarci: false });
    const done = resumeChapter2({ ...both, clues: ['bootPrint'] }).state;
    expect(done.flags).toMatchObject({ measuredOld: true, measuredMarci: true });
  });
  it('a nyomok a naplóba kerülnek, a mérés nem kötelező', () => {
    const r = send(searching(), { type: 'clue:found', id: 'woodshed' }, { type: 'clue:found', id: 'well' });
    expect(clueLog2(r.state).notes).toEqual(['clue.phoneCall.note', 'clue.woodshed.note', 'clue.well.note']);
    expect(r.state.beat).toBe('search');
  });
  it('Marci bácsi mondatai megvannak', () => {
    for (const l of [...SEARCH.shed, ...SEARCH.well]) expect(TEXTS2[l.textId], l.textId).toBeTruthy();
  });
});

describe('keresés: útvonalak', () => {
  const solids = [...houseLayout().walls, ...yardLayout().barriers], step = 0.05;
  const legs = { shed: [...C.toYard, ...C.toShed], well: [C.toShed.at(-1)!, ...C.toWell] };
  it.each(Object.entries(legs))('%s: végig szabad az út, így sosem akad el', (_n, path) => {
    path.slice(1).forEach((to, i) => {
      const from = path[i]!, length = Math.hypot(to.x - from.x, to.z - from.z);
      for (let d = 0; d <= length; d += step) {
        const x = from.x + ((to.x - from.x) * d) / length, z = from.z + ((to.z - from.z) * d) / length;
        // A bejárat nyílása szűkebb, ott elég, ha a teste átfér.
        const room = z < 10.2 ? 0.25 : 0.4;
        for (const s of solids) if (s.y1 > 0 && s.y0 < 1.6) expect(Math.hypot(Math.max(s.x0 - x, 0, x - s.x1), Math.max(s.z0 - z, 0, z - s.z1)), `${x.toFixed(2)}; ${z.toFixed(2)}`).toBeGreaterThan(room);
      }
    });
  });
  it('a várakozóhelyéről nem zárja el a játékost a megnézendő helytől', () => {
    const s = YARD_OBJECTS.shed, w = YARD_OBJECTS.well;
    const shed = C.toShed.at(-1)!, well = C.toWell.at(-1)!;
    expect(Math.hypot(shed.x - (s.x + (s.room + s.width) / 2), shed.z - (s.z + s.depth + 0.8))).toBeGreaterThan(CHARACTER.radius * 2);
    expect(Math.hypot(well.x - w.x, well.z - w.z)).toBeGreaterThan(1.4);
  });
});

describe('keresés: megnézhető helyek', () => {
  const world = new World(), interactor = new Interactor(world), eye = 1.62 - 0.34;
  const at = (x: number, z: number, tx: number, ty: number, tz: number, things: readonly string[]) => interactor.pick({ x, y: eye, z }, Math.atan2(x - tx, z - tz), Math.atan2(ty - eye, Math.hypot(tx - x, tz - z)), [], { things: new Set(things) as never, person: undefined, prints: undefined })?.thing;
  const middle = (id: string) => { const { box: b } = thingTargets().find((t) => t.thing === id)!; return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2] as const; };
  it('a fásszínbe elölről be lehet nézni, oldalról nem', () => {
    const [x, y, z] = middle('woodshed');
    expect(at(x, 7.7, x, y, z, ['woodshed'])).toBe('woodshed');
    expect(at(x + 2.2, z, x, y, z, ['woodshed'])).toBeUndefined();
    expect(at(x, 7.7, x, y, z, [])).toBeUndefined();
  });
  it('a kút minden oldalról megnézhető', () => {
    const [x, , z] = middle('well');
    for (const [dx, dz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]] as const) expect(at(x + dx, z + dz, x, 0.5, z, ['well'])).toBe('well');
  });
});

describe('nyommérés', () => {
  const print = { x: 6, z: 20, yaw: 0.3, side: -1 as const };
  const run = (m: PrintMeasure, seconds: number, slide = 0, talking = false) => {
    const events: string[] = [];
    for (let i = 0; i < seconds * 60; i++) { if (slide) m.slide(slide / 60); const e = m.update(1 / 60, talking); if (e) events.push(e); }
    return events;
  };
  it('a kamera a nyom fölé kerül, addig a léc nem mozog', () => {
    const m = new PrintMeasure();
    m.open(print, 'old', false);
    const { offset } = m;
    expect(Math.abs(offset)).toBeGreaterThan(M.snap * 4);
    m.slide(0.01);
    expect(m.offset).toBe(offset);
    run(m, M.lowerTime + 0.1);
    expect(m.blend).toBe(1);
    expect(m.camera.y).toBeCloseTo(-0.34 + M.camera.height);
    m.slide(0.01);
    expect(m.offset).toBeCloseTo(offset + 0.01);
  });
  it('5 mm-en belül a helyére áll, gyors mozdulattal sem ugorja át, és egyszer szól', () => {
    for (const speed of [0.02, 0.1, 8]) {
      const m = new PrintMeasure();
      m.open(print, 'old', false);
      run(m, M.lowerTime + 0.1);
      const events = run(m, 6, -Math.sign(m.offset) * speed);
      expect(events.filter((e) => e === 'measured'), String(speed)).toHaveLength(1);
      expect(m.offset).toBe(0);
    }
  });
  it('a léc nem csúszik ki a képből', () => {
    const m = new PrintMeasure();
    m.open(print, 'old', false);
    run(m, M.lowerTime + 0.1);
    run(m, 5, Math.sign(m.offset) * 0.5);
    expect(Math.abs(m.offset)).toBeLessThanOrEqual(M.reach);
  });
  it('első mérés után visszatér; a másodiknál a két nyom négy másodpercig egymás mellett látszik', () => {
    const measure = (second: boolean) => {
      const m = new PrintMeasure();
      m.open(print, 'marci', second);
      run(m, M.lowerTime + 0.1);
      const events = run(m, 1, -Math.sign(m.offset) * 0.3);
      let shown = 0;
      for (let i = 0; i < 60 * 20 && m.active; i++) { if (m.ghost > 0.99) shown++; const e = m.update(1 / 60, false); if (e) events.push(e); }
      return { events, shown: shown / 60 };
    };
    expect(measure(false)).toEqual({ events: ['measured', 'done'], shown: 0 });
    const { events, shown } = measure(true);
    expect(events).toEqual(['measured', 'compared', 'done']);
    expect(shown).toBeGreaterThanOrEqual(M.compareTime - 0.1);
  });
  it('megvárja, amíg Dani végigmondja; E-vel félbehagyható', () => {
    const m = new PrintMeasure();
    m.open(print, 'old', false);
    run(m, M.lowerTime + 0.1);
    run(m, 1, -Math.sign(m.offset) * 0.3);
    run(m, 20, 0, true);
    expect(m.blend).toBe(1);
    const other = new PrintMeasure();
    other.open(print, 'old', false);
    run(other, M.lowerTime + 0.1);
    other.close();
    expect(run(other, M.lowerTime + 0.2)).toEqual(['done']);
    expect(other.active).toBe(false);
  });
});

describe('melyik nyomot méri', () => {
  const old = arrivalPrints(), boots = new WalkPrints('marci'), own = new WalkPrints('dani');
  boots.trail(C.fromGate, CHARACTER.stride);
  own.trail([{ x: 9, z: 20 }, { x: 9, z: 16 }], 0.7);
  const offers = { old, marci: boots.prints, own: own.prints };
  it('csizmánál mindig a bal, csorba sarkú nyomot választja', () => {
    for (const p of old.slice(2, -2)) expect(nearestPrint(offers, p.x, p.z)).toMatchObject({ kind: 'old', print: { side: -1 } });
    expect(boots.prints.length).toBe(boots.count);
    for (const p of boots.prints.filter((q) => q.z > 15 && q.z < 22 && Math.abs(q.x - 6) > 0.7)) expect(nearestPrint(offers, p.x, p.z)).toMatchObject({ kind: 'marci', print: { side: -1 } });
  });
  it('a saját nyomot is, de érintetlen havon semmit; ami nincs felkínálva, azt nem', () => {
    const p = own.prints[2]!;
    expect(nearestPrint(offers, p.x, p.z)?.kind).toBe('own');
    expect(nearestPrint(offers, 14, 12)).toBeUndefined();
    expect(nearestPrint({}, old[4]!.x, old[4]!.z)).toBeUndefined();
  });
  it('a 26 és a 30 centi a léc osztásán is annyi', () => {
    expect(Math.round(FOOTPRINTS.soles.marci.size[0] * 100)).toBe(30);
    expect(Math.round(FOOTPRINTS.soles.dani.size[0] * 100)).toBe(26);
    expect(M.ruler.size[0]).toBeGreaterThan(FOOTPRINTS.soles.marci.size[0]);
  });
});

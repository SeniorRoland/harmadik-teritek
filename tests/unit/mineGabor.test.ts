import { describe, expect, it } from 'vitest';
import { CHAPTER4, GROUND, MINE as M } from '../../src/config';
import { initialChapter4, reduceChapter4, resumeChapter4 } from '../../src/story/chapter4/machine';
import { clueLog4, hintOf4 } from '../../src/story/chapter4/clues';
import { CASSETTE_CODE, CASSETTE_START, toldCode } from '../../src/story/chapter4/puzzles/cassette';
import { DialLock } from '../../src/story/chapter3/box';
import { CAUGHT, CRASH, OFFICE_TALK } from '../../src/story/chapter4/dialogue';
import { offered } from '../../src/story/chapter2/dialogues';
import { createSeeker, retry, type Runaway, type SeekerAct, stepSeeker } from '../../src/story/chapter4/seeker';
import { TEXTS4 } from '../../src/story/chapter4/texts.hu';
import type { Story4Command, Story4Event, Story4State } from '../../src/story/chapter4/types';
import { createWalk, type Point, stepWalk } from '../../src/world/characters/walk';
import { mineRoom, mineSolids, plowBoxes } from '../../src/world/mine/plan';
import { pieceSolids } from '../../src/world/mine/pieces';
import { yardGround } from '../../src/world/mine/yardGround';
import { departure } from '../../src/world/mine/departure';

const { chase: C } = CHAPTER4;

function runner(from: Partial<Story4State> = {}) {
  const first = resumeChapter4({ ...initialChapter4(), beat: 'office', ...from }), log: Story4Command[] = [...first.commands];
  const r = {
    state: first.state, log,
    send(...events: Story4Event[]) { for (const e of events) { const x = reduceChapter4(r.state, e); r.state = x.state; log.push(...x.commands); } return r; },
    wait(s: number, talking = false) { for (let i = 0; i < s * 10; i++) r.send({ type: 'tick', dt: 0.1, talking }); return r; },
    said: () => log.flatMap((c) => (c.type === 'say' ? [c.textId] : [])),
  };
  return r;
}
const key: Story4Event = { type: 'clue:found', id: 'gateKey' }, plan: Story4Event = { type: 'plan:read', id: 'third' }, note: Story4Event = { type: 'clue:found', id: 'ottoNote' };

describe('Ottó kazettája', () => {
  it('csak a 18 52 nyitja, és nyitva marad', () => {
    let opened = 0;
    for (let n = 0; n < 10000; n++) {
      const lock = new DialLock(CASSETTE_START, CASSETTE_CODE), digits = String(n).padStart(4, '0');
      [...digits].forEach((d, i) => { lock.move(i === 0 ? 0 : 1); for (let k = 0; k < Number(d) && !lock.open; k++) lock.turn(1); });
      if (lock.open) { opened++; expect(lock.digits.join('')).toBe('1852'); }
    }
    expect(opened).toBeGreaterThan(0);
  });
  it('a szalag másik két időpontjáról Dani megmondja, miért nem az; a többiről hallgat, és semmi nem zárul el', () => {
    expect(toldCode([1, 9, 1, 0])).toBe('1910');
    expect(toldCode([2, 1, 3, 2])).toBe('2132');
    expect(toldCode([1, 8, 5, 2])).toBeUndefined();
    const r = runner().send({ type: 'cassette:looked' }, ...(['1910', '2132', undefined, '1910'] as const).map((code): Story4Event => ({ type: 'cassette:tried', code })));
    expect(r.said()).toEqual(['cassette.look', 'cassette.1910', 'cassette.2132', 'cassette.1910']);
    expect(r.send({ type: 'cassette:opened' }).said().at(-1)).toBe('cassette.open');
    expect(r.send({ type: 'cassette:opened' }, { type: 'cassette:tried', code: '1910' }).said().at(-1)).toBe('cassette.open');
    expect(runner(r.state).state.flags['cassette']).toBe(true);
  });
  it('a két segítség sorban jön, de csak annak, aki már látta', () => {
    expect(runner().wait(CHAPTER4.hintSay - 1).said()).toEqual([]);
    expect(runner().wait(CHAPTER4.hintSay + 1).said()).toEqual(['hint.papers4']);
    const r = runner().send({ type: 'cassette:looked' }).wait(CHAPTER4.help.first + 1);
    expect(r.said()).toEqual(['cassette.look', 'hint.cassette']);
    expect(clueLog4(r.state).hint).toBe('hint.cassette');
    expect(r.wait(CHAPTER4.help.second + 1).said().at(-1)).toBe('hint.cassette2');
  });
  it('Ottó feljegyzése után a szalagról alkotott véleményéhez méri', () => {
    for (const t of ['knew', 'tricked', 'open'] as const) expect(runner({ flags: { [`theory.${t}`]: true } }).send(note).said()).toEqual(['clue.ottoNote.say', `ottoNote.${t}`]);
  });
});

describe('az ütemterv és Gábor érkezése', () => {
  it('csak a III. kamra sora jó; a rossz nem zár el semmit', () => {
    const r = runner().send({ type: 'plan:read', id: 'first' }, { type: 'plan:read', id: 'second' });
    expect(r.said()).toEqual(['floodPlan.wrong', 'floodPlan.wrong']);
    expect(r.send(plan).state.clues).toContain('floodPlan');
  });
  it('a három tárgy előtt nem jön, akárhogy telik az idő; utánuk szabad kéz kell, és Dani hosszú gondolatait nem várja végig', () => {
    const three = [key, plan, note];
    for (const missing of three) expect(runner().send(...three.filter((e) => e !== missing), { type: 'clue:found', id: 'defector' }, { type: 'gabor:met' }).wait(300).state.beat).toBe('office');
    const r = runner().send(...three).wait(5, true);
    expect(r.state.beat).toBe('office');
    expect(runner(r.state).wait(8, true).state.beat).toBe('gabor');
    r.send({ type: 'ui:blocking', on: true }).wait(20);
    expect(r.state.beat).toBe('office');
    expect(r.send({ type: 'ui:blocking', on: false }).wait(CHAPTER4.gabor.after + 0.3).state.beat).toBe('gabor');
    expect(runner().send(...three, { type: 'gabor:met' }).state.beat).toBe('gabor');
  });
  it('a kapunál azt mondja, ami még hátravan: a kulcs, az ütemterv, a kazetta, majd a búvóhely', () => {
    const gate: Story4Event = { type: 'gate:tried' };
    expect(runner().send(gate).said()).toEqual(['yard.back']);
    expect(runner().send(key, gate).said().at(-1)).toBe('yard.plan');
    expect(runner().send(key, plan, gate).said().at(-1)).toBe('yard.cassette');
    expect(runner({ beat: 'chase' }).send(gate).said()).toEqual(['yard.chase']);
    expect(runner({ beat: 'chase' }).send({ type: 'gabor:gone' }, gate).said()).toEqual(['signal.plow', 'hint.gone', 'hint.gone']);
  });
  it('miután Gábor elhajtott, Dani tudja, hová menjen, és mentés után sem jön vissza', () => {
    const r = runner({ beat: 'chase' }).send({ type: 'gabor:gone' }, { type: 'gabor:gone' });
    expect(r.said()).toEqual(['signal.plow', 'hint.gone']);
    expect(hintOf4(r.state)).toBe('hint.gone');
    expect(clueLog4(r.state).hint).toBe('hint.gone');
    expect(runner(r.state).state.flags['plowGone']).toBe(true);
  });
  it('a csattanás előtt nem lehet elmenni; utána a lopakodás, majd a kompresszorház jön', () => {
    const r = runner({ beat: 'gabor' }).send({ type: 'office:left' }, { type: 'gabor:out' }, { type: 'office:left' });
    expect(r.state.beat).toBe('gabor');
    r.send({ type: 'crash' }, { type: 'gabor:out' });
    expect(hintOf4(r.state)).toBe('hint.chase');
    expect(r.send({ type: 'office:left' }).state.beat).toBe('chase');
    expect(r.wait(C.hint + 0.5).said()).toContain('hint.chase');
    r.send({ type: 'lamp:seen', lured: true }, { type: 'lamp:seen', lured: true });
    expect(r.said().filter((t) => t === 'chase.lamp')).toHaveLength(1);
    expect(clueLog4(r.state).questions).toContain('question.whyHelp');
    expect(r.send({ type: 'compressor', inside: true }).state.beat).toBe('signal');
  });
  it('a beszélgetés: a szalag nélkül is végigvihető, a papíroknál ér véget, és Dani sosem adja oda őket', () => {
    expect(offered(OFFICE_TALK, [], []).map((q) => q.id)).toEqual(['b.fire', 'b.note', 'b.papa']);
    const all = offered(OFFICE_TALK, ['tape'], []);
    expect(all).toHaveLength(4);
    expect(all.filter((q) => q.ends).map((q) => q.id)).toEqual(['b.papa']);
    for (const { textId } of [...CAUGHT, ...CRASH, ...OFFICE_TALK.flatMap((q) => [{ textId: q.textId }, ...q.answer])]) expect(TEXTS4[textId], textId).toBeTruthy();
    const talked = runner().send({ type: 'question:answered', id: 'b.fire' }, { type: 'question:answered', id: 'b.fire' }).state;
    expect(clueLog4(talked).said).toContainEqual({ ask: 'b.fire', reply: ['b.fire.answer'] });
  });
});

/** Ami egy álló embert a válláig takar. */
const solids = [...mineSolids(), ...pieceSolids(), ...plowBoxes()];
function open(a: Point, b: Point): boolean {
  const height = GROUND.level + 1.35, dx = b.x - a.x, dz = b.z - a.z;
  return !solids.some((c) => {
    if (c.y1 < height || c.y0 > height) return false;
    let from = 0, to = 1;
    for (const [at, d, lo, hi] of [[a.x, dx, c.x0, c.x1], [a.z, dz, c.z0, c.z1]] as const) {
      if (Math.abs(d) < 1e-9) { if (at < lo || at > hi) return false; continue; }
      from = Math.max(from, Math.min((lo - at) / d, (hi - at) / d));
      to = Math.min(to, Math.max((lo - at) / d, (hi - at) / d));
    }
    return from < to;
  });
}

describe('Gábor keresése az udvaron', () => {
  const ground = yardGround(), DT = 0.1, goal = { x: M.compressor.x0 - 0.6, z: 2 }, corner = { x: C.corner.x, z: C.corner.z };
  const from = CHAPTER4.gabor.out.at(-1)!;

  /** Dani: `plan` mondja meg, hová menne; a test ugyanazon a rácson jár. */
  function play(plan: (at: Point, k: ReturnType<typeof createSeeker>) => { to: Point; gait: Runaway['gait'] } | undefined, phone = false) {
    const k = createSeeker(), w = createWalk(from.x, from.z, 0), acts: SeekerAct[] = [];
    let at: Point = { x: 291.75, z: 11.2 }, path: Point[] = [], target: Point | undefined, stuck = 0, won = Infinity, least = Infinity;
    for (let t = 0; t < C.limit + 60 && k.state !== 'gone'; t += DT) {
      const wish = plan(at, k), gait = wish?.gait;
      if (wish && wish.to !== target) { target = wish.to; path = ground.route(at, wish.to); }
      if (wish && path[0]) {
        const step = { crouch: 0.9, walk: 1.9, fast: 2.9 }[gait ?? 'walk'] * DT, d = Math.hypot(path[0].x - at.x, path[0].z - at.z);
        at = d <= step ? path.shift()! : { x: at.x + ((path[0].x - at.x) / d) * step, z: at.z + ((path[0].z - at.z) / d) * step };
      }
      if (Math.hypot(at.x - goal.x, at.z - goal.z) < 0.5) { won = t; break; }
      const o = stepSeeker(k, { dt: DT, x: w.x, z: w.z, yaw: w.yaw, arrived: w.path.length === 0 && w.speed < 0.05, player: { ...at, phone, inside: mineRoom(at.x, at.z, 0) !== undefined, gait: wish && path.length ? gait : undefined }, clear: () => open(w, at) }, (a, b) => ground.route(a, b));
      if (o.path) w.path = o.path;
      w.pace = o.pace;
      const before = { x: w.x, z: w.z };
      stepWalk(w, DT, { x: 0, z: 0 }, o.face);
      stuck = w.path.length && Math.hypot(w.x - before.x, w.z - before.z) < 1e-4 && w.turning === 0 ? stuck + DT : 0;
      expect(stuck, `${w.x}; ${w.z}`).toBeLessThan(3);
      if (k.state === 'lured') least = Math.min(least, Math.hypot(w.x - C.lamp.at.x, w.z - C.lamp.at.z));
      acts.push(...o.acts);
      if (o.acts.includes('caught')) { retry(k); at = { ...corner }; path = []; target = undefined; Object.assign(w, createWalk(from.x, from.z, 0)); }
    }
    return { k, acts, won, least, at: w };
  }

  it('minden megállója elérhető az udvarról, és a lámpásig nem jut el', () => {
    for (const { at } of C.route) for (const to of [...C.route.map((r) => r.at), C.lamp.stand, C.plow]) expect(ground.route(at, to).length + (at === to ? 1 : 0), `${at.x} → ${to.x}`).toBeGreaterThan(0);
    for (const to of [goal, C.corner]) expect(ground.route(from, to).at(-1)!.x).toBeCloseTo(to.x, 0);
    expect(Math.hypot(C.lamp.stand.x - C.lamp.at.x, C.lamp.stand.z - C.lamp.at.z)).toBeGreaterThan(5);
  });
  it('12 m-ig lát a fénykúpban, azon kívül 4 m-ig, falon át sehol', () => {
    const look = (x: number, z: number, clear = true) => {
      const k = createSeeker(), acts: SeekerAct[] = [];
      k.tried = C.grace;
      for (let i = 0; i < 10; i++) acts.push(...stepSeeker(k, { dt: 0.1, x: 0, z: 0, yaw: 0, arrived: false, player: { x, z, phone: false, inside: false, gait: undefined }, clear: () => clear }, () => []).acts);
      return k.state;
    };
    expect(look(0, 11.5)).toBe('approach');
    expect(look(0, 12.5)).toBe('search');
    expect(look(6, 8)).toBe('search');
    expect(look(3.5, 0)).toBe('approach');
    expect(look(0, 8, false)).toBe('search');
  });
  it('tétlenül: vagy megtalálja, vagy nem, de három percen belül feladja, és a hókotróhoz megy', () => {
    const { k, acts, at } = play(() => undefined);
    expect(k.state).toBe('gone');
    expect(acts.filter((a) => a === 'over')).toHaveLength(1);
    expect(Math.hypot(at.x - C.plow.x, at.z - C.plow.z)).toBeLessThan(1);
  });
  it('mindig elkapva: a harmadik próbálkozásnál kigyullad a lámpa, Gábor odamegy, és többé nem fogja meg', () => {
    const { k, acts } = play((_, s) => (s.attempt < C.tries ? { to: C.route[0].at, gait: 'walk' } : undefined));
    expect(acts.filter((a) => a === 'caught')).toHaveLength(C.tries - 1);
    expect(acts.filter((a) => a === 'lamp')).toHaveLength(1);
    expect(k.state).toBe('gone');
  });
  it('az első próbálkozáskor egyszer felvillan a lámpa, de sosem arra, amerre Gábor épp tart', () => {
    const flash = (yaw: number) => {
      const k = createSeeker();
      k.tried = C.lamp.flashAt;
      return stepSeeker(k, { dt: 0.1, x: 300.6, z: -1.4, yaw, arrived: false, player: { x: 290, z: 14, phone: false, inside: false, gait: undefined }, clear: () => false }, () => []).acts.includes('flash');
    };
    const toward = Math.atan2(C.lamp.at.x - 300.6, C.lamp.at.z + 1.4);
    expect(flash(toward)).toBe(false);
    expect(flash(toward + 0.8)).toBe(false);
    expect(flash(toward + Math.PI / 2)).toBe(true);
    expect(flash(toward + Math.PI)).toBe(true);
    // A körútján hamar sorra kerül, de csak egyszer.
    expect(play(() => ({ to: { x: 284, z: 15 }, gait: 'crouch' })).acts.filter((a) => a === 'flash')).toHaveLength(1);
  });
  it('a hókotró útja szabad: a helyéről kitolat, és a kapun megy ki', () => {
    const { back, on } = departure(), way = [...back, ...on], walls = [...mineSolids(), ...pieceSolids()].filter((b) => b.y0 < GROUND.level + 1.7 && b.y1 > GROUND.level + 0.3);
    expect(back[0]).toMatchObject({ x: M.plow.x, z: M.plow.z });
    expect(Math.hypot(on[0]!.x - back.at(-1)!.x, on[0]!.z - back.at(-1)!.z)).toBeLessThan(0.01);
    expect(on.at(-1)!.x).toBeLessThan(M.gate.x - 60);
    for (const { x, z } of way) for (const b of walls) expect(Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)), `${x.toFixed(1)}; ${z.toFixed(1)}`).toBeGreaterThan(1.3);
  });
  it('ezer véletlen végigjátszás: a lopakodás mindig véget ér három percen belül', () => {
    let seed = 7, wins = 0, caught = 0;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let n = 0; n < 1000; n++) {
      const phone = rnd() < 0.3, drive = rnd();
      let wish: { to: Point; gait: Runaway['gait'] } | undefined, left = 0;
      const { k, acts, won, least } = play((at) => {
        if ((left -= DT) <= 0 || !wish) {
          left = 1 + rnd() * 9;
          const gait = (['crouch', 'walk', 'fast'] as const)[Math.floor(rnd() * 3)]!;
          wish = rnd() < 0.2 ? { to: at, gait } : { to: rnd() < drive ? goal : { x: M.yard.x0 + rnd() * 50, z: M.yard.z0 + rnd() * 35 }, gait };
        }
        return wish;
      }, phone);
      expect(k.time, `${n}`).toBeLessThan(C.limit + 60);
      if (won < Infinity) wins++; else expect(acts, `${n}`).toContain('over');
      expect(acts.filter((a) => a === 'caught').length).toBeLessThan(C.tries);
      if (acts.includes('caught')) caught++;
      expect(least).toBeGreaterThan(3);
    }
    // A keresés igazi veszély, de nem fal: sokan elsőre átjutnak, sokakat megtalál.
    console.info(`átjutott ${wins}, elkapva ${caught}`);
    expect(wins).toBeGreaterThan(300);
    expect(caught).toBeGreaterThan(100);
  }, 60000);
});

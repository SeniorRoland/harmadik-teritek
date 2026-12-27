import { describe, expect, it } from 'vitest';
import { mouthAt, syllables } from '../../src/audio/mumble';
import { CHARACTER as C, SPEAKERS } from '../../src/config';
import { TEXTS2 } from '../../src/story/chapter2/texts.hu';
import { createWalk, gazeAt, goAround, stepWalk, turnBetween } from '../../src/world/characters/walk';

const FAR = { x: 50, z: 50 }, DT = 1 / 60;
const run = (w: ReturnType<typeof createWalk>, seconds: number, other = FAR, face?: typeof FAR) => { for (let t = 0; t < seconds; t += DT) stepWalk(w, DT, other, face); };

describe('a szereplő járása', () => {
  it('odaér, megáll, és közben nem lépi túl a sebességét', () => {
    const w = createWalk(0, 0, 0);
    w.path = [{ x: 0, z: 3 }, { x: 2, z: 3 }];
    let fastest = 0, longest = 0;
    for (let t = 0; t < 12; t += DT) { const { x, z } = w; stepWalk(w, DT, FAR); fastest = Math.max(fastest, w.speed); longest = Math.max(longest, Math.hypot(w.x - x, w.z - z)); }
    expect(Math.hypot(w.x - 2, w.z - 3)).toBeLessThan(0.06);
    expect(w.path).toEqual([]);
    expect(w.speed).toBe(0);
    expect(fastest).toBeCloseTo(C.speed, 2);
    expect(longest).toBeLessThanOrEqual(C.speed * DT + 1e-9);
  });
  it('akit sokáig nem engednek el, az kikerüli az útjában állót', () => {
    const w = createWalk(0, 0, 0), other = { x: 0.1, z: 2 };
    w.path = [{ x: 0, z: 5 }];
    const go = (seconds: number, free = true) => { let near = Infinity; for (let t = 0; t < seconds; t += DT) { stepWalk(w, DT, other); goAround(w, DT, other, () => free); near = Math.min(near, Math.hypot(w.x - other.x, w.z - other.z)); } return near; };
    go(4);
    expect(w.z).toBeLessThan(1.2);
    expect(go(16)).toBeGreaterThan(C.radius);
    expect(w.z).toBeCloseTo(5, 1);
  });
  it('ha nincs hely kikerülni, várakozás után lassan továbbmegy', () => {
    const w = createWalk(0, 0, 0), other = { x: 0.1, z: 2 };
    w.path = [{ x: 0, z: 5 }];
    let fastest = 0;
    const go = (seconds: number) => { for (let t = 0; t < seconds; t += DT) { stepWalk(w, DT, other); goAround(w, DT, other, () => false); if (w.pushing) fastest = Math.max(fastest, w.speed); } };
    go(4.5);
    expect(w.z).toBeLessThan(1.2);
    go(16);
    expect(w.z).toBeCloseTo(5, 1);
    expect(fastest).toBeLessThanOrEqual(C.speed * C.push.pace + 0.02);
  });
  it('ha a játékos egy közbenső ponton áll, azt kihagyja', () => {
    const w = createWalk(0, 0, 0), other = { x: 0, z: 2.8 };
    w.path = [{ x: 0, z: 3 }, { x: 0, z: 6 }];
    for (let t = 0; t < 25; t += DT) { stepWalk(w, DT, other); goAround(w, DT, other, () => true, true); }
    expect(w.z).toBeCloseTo(6, 1);
  });
  it('ha a játékos éppen az úticélján áll, megáll előtte', () => {
    const w = createWalk(0, 0, 0), other = { x: 0, z: 3 };
    w.path = [{ x: 0, z: 3 }];
    for (let t = 0; t < 12; t += DT) { stepWalk(w, DT, other); goAround(w, DT, other, () => true, true); }
    expect(w.path).toEqual([]);
    expect(w.z).toBeLessThan(2.5);
  });
  it('a háta mögé előbb megfordul, csak aztán indul', () => {
    const w = createWalk(0, 0, 0);
    w.path = [{ x: 0, z: -2 }];
    run(w, 0.5);
    expect(Math.hypot(w.x, w.z)).toBe(0);
    expect(w.turning).toBe(1);
    run(w, 6);
    expect(w.z).toBeCloseTo(-2, 1);
  });
  it('ha a játékos az útjában áll, megáll előtte, és továbbmegy, ha szabad az út', () => {
    const w = createWalk(0, 0, 0);
    w.path = [{ x: 0, z: 4 }];
    run(w, 6, { x: 0, z: 2 });
    expect(w.speed).toBe(0);
    expect(2 - w.z).toBeGreaterThan(C.radius);
    run(w, 8);
    expect(w.z).toBeCloseTo(4, 1);
  });
  it('állva a kis eltérést a fejére hagyja, a nagyra egész testtel fordul', () => {
    const near = createWalk(0, 0, 0), side = createWalk(0, 0, 0);
    run(near, 3, FAR, { x: 1, z: 2 });
    expect(near.yaw).toBe(0);
    run(side, 3, FAR, { x: 3, z: 0 });
    expect(Math.abs(turnBetween(side.yaw, Math.PI / 2))).toBeLessThan(C.faceDone + 0.05);
  });
});

describe('a szereplő tekintete', () => {
  const eye = { x: 0, y: 1.6, z: 0 }, out = { yaw: 0, pitch: 0 };
  it('a szemközt állóra néz, legfeljebb 60 fokos fejfordítással', () => {
    expect(gazeAt(0, eye, { x: 0, y: 1.6, z: 2 }, out)).toEqual({ yaw: 0, pitch: 0 });
    expect(gazeAt(0, eye, { x: 5, y: 1.6, z: 0.5 }, out).yaw).toBeCloseTo(C.gazeYaw, 5);
    expect(C.gazeYaw).toBeLessThanOrEqual(Math.PI / 3 + 0.01);
  });
  it('a háta mögé nem tekeri a fejét', () => expect(gazeAt(0, eye, { x: 0.1, y: 1.6, z: -2 }, out)).toEqual({ yaw: 0, pitch: 0 }));
  it('0,8 méteren belül elfordítja az arcát', () => {
    for (const x of [-0.2, 0.2]) expect(Math.abs(gazeAt(0, eye, { x, y: 1.6, z: 0.6 }, out).yaw)).toBeGreaterThan(0.6);
  });
});

describe('a szereplő szája', () => {
  const list = syllables(TEXTS2['marci.hello.3']!, SPEAKERS.marci.pace), last = list.at(-1)!;
  it('szótagonként nyílik, a szünetben és a végén csukva van', () => {
    for (const s of list) expect(mouthAt(list, s.start + s.length / 2)).toBeGreaterThan(0.1);
    expect(mouthAt(list, last.start + last.length + 0.01)).toBe(0);
    for (let t = 0; t < last.start; t += 0.01) { const m = mouthAt(list, t); expect(m).toBeGreaterThanOrEqual(0); expect(m).toBeLessThanOrEqual(1); }
  });
});

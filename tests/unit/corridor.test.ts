import { describe, expect, it } from 'vitest';
import { FAMILY_PHOTO_ALIGN as F, MINE, MINERS_PHOTO as P, PLAYER } from '../../src/config';
import { MINERS_SETUP, PhotoAlign } from '../../src/interact/PhotoAlign';
import { TAG_NAMES, TAGS } from '../../src/story/chapter4/puzzles/tagBoard';
import { TEXTS4 } from '../../src/story/chapter4/texts.hu';
import { boardTags } from '../../src/render/MinersPhoto';
import { aimedTag, hookAt, spotBoxes, TAG_BOARD as B } from '../../src/world/mine/pieces';

const { corridor: O, plant } = MINE, wall = plant.z0 + plant.wall, eye = O.photo;
/** A fal egy pontja a kép arányában. */
const onPhoto = (x: number, y: number) => ({ u: (x - eye.x) / (eye.height * (P.width / P.height)) + 0.5, v: 0.5 - (y - eye.y) / eye.height });
const lookAt = (x: number, y: number) => { const dx = x - eye.x, dy = y - eye.y, dz = eye.z - B.z - 0.04; return [-Math.atan2(dx, dz), Math.atan2(dy, Math.hypot(dx, dz))] as const; };

describe('A felvételi folyosó és a bányászfotó', () => {
  it('az óra, a tábla és a lámpaszekrény a képen ott van, ahol a falon', () => {
    const clock = onPhoto(O.clock.x, O.clock.y), left = onPhoto(B.x - B.w / 2, B.y + B.h), right = onPhoto(B.x + B.w / 2, B.y);
    expect(clock.u).toBeCloseTo(P.clock.x, 1.7);
    expect(clock.v).toBeCloseTo(P.clock.y, 1.7);
    expect(left.u).toBeCloseTo(P.board.x, 1.7);
    expect(left.v).toBeCloseTo(P.board.y, 1.7);
    expect(right.u).toBeCloseTo(P.board.x + P.board.width, 1.7);
    expect(right.v).toBeCloseTo(P.board.y + P.board.height, 1.7);
    const rack = onPhoto(O.rack.x + O.rack.w / 2, O.rack.y + O.rack.h);
    expect(rack.u).toBeCloseTo(P.rack.width, 1.7);
    expect(rack.v).toBeCloseTo(P.rack.y, 1.7);
  });
  it('a képen és a táblán ugyanaz a harminc szám van, és mindkettőn a 317-es hiányzik', () => {
    expect(boardTags().map((t) => t.number)).toEqual(Array.from({ length: TAGS.columns * TAGS.rows }, (_, i) => TAGS.from + i));
    expect(boardTags().filter((t) => !t.present).map((t) => t.number)).toEqual([TAGS.missing]);
  });
  it('a kép nézőpontja a folyosón van, és az északi falra néz', () => {
    expect(eye.x).toBeGreaterThan(plant.lampRoom);
    expect(eye.x).toBeLessThan(plant.guard);
    expect(eye.z).toBeGreaterThan(wall);
    expect(MINERS_SETUP).toMatchObject({ yaw: 0, pitch: 0, choosing: true });
    expect(MINERS_SETUP.seekPitch).toBeCloseTo(-Math.atan((PLAYER.eyeHeight - eye.y) / (eye.z - wall)));
  });
  it('a nézőpontból mind a harminc kampó kiválasztható, a tábla mellett semmi', () => {
    for (let i = 0; i < TAGS.columns * TAGS.rows; i++) {
      const [x, y] = hookAt(i);
      // A biléta és a névtábla is ugyanahhoz a számhoz tartozik.
      for (const drop of [0, B.plate.drop + B.plate.h / 2]) expect(aimedTag(eye, ...lookAt(B.x + x, B.y + y - drop))).toBe(TAGS.from + i);
    }
    expect(aimedTag(eye, 0, 0)).toBeUndefined();
    expect(aimedTag(eye, Math.PI, 0)).toBeUndefined();
    expect(aimedTag(eye, ...lookAt(B.x + B.w, B.y))).toBeUndefined();
  });
  it('a lefestett név az, amelyiket Dani kimondja', () => {
    expect(TEXTS4['clue.board.say']!.toUpperCase()).toContain(TAG_NAMES[TAGS.missing]!);
  });
  it('minden megnézhető tárgynak van kiterjedése', () => {
    for (const { spot, box } of spotBoxes()) { expect(box.x1, spot).toBeGreaterThan(box.x0); expect(box.y1, spot).toBeGreaterThan(box.y0); expect(box.z1, spot).toBeGreaterThan(box.z0); }
  });
});

describe('A bányászkép illesztése', () => {
  const there = { x: eye.x, z: eye.z, yaw: 0, pitch: MINERS_SETUP.seekPitch };
  const run = (a: PhotoAlign, seconds: number, view: { x: number; z: number; yaw: number; pitch: number } = there) => { for (let t = 0; t < seconds; t += 0.05) a.update(0.05, view); };
  it('a múltban választhat, aztán visszatér, és újra megnyitható', () => {
    const a = new PhotoAlign();
    for (let i = 0; i < 2; i++) {
      a.open(MINERS_SETUP);
      expect(a.choosing).toBe(false);
      run(a, F.holdTime + F.snapTime + 0.2);
      expect(a.choosing).toBe(true);
      // Tíz másodperce van megtalálni a nevet.
      run(a, 9.6);
      expect(a.choosing).toBe(true);
      run(a, 0.4 + F.snapTime + 0.2);
      expect(a.active).toBe(false);
    }
  });
  it('a tűrés képenként külön enged: a hosszú keresés az egyiknél nem könnyíti a másikat', () => {
    const a = new PhotoAlign(), off = { ...there, x: eye.x + (F.posTolerance + F.relaxedPosTolerance) / 2 };
    a.open();
    run(a, F.relaxedAfter + 1);
    a.cancel();
    a.open(MINERS_SETUP);
    run(a, F.holdTime + 1, off);
    expect(a.phase).toBe('seeking');
    run(a, F.relaxedAfter, off);
    expect(a.phase).not.toBe('seeking');
  });
});

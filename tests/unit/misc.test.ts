import { describe, expect, it } from 'vitest';
import { DOORS, HOUSE, PLACEMENTS, ROOMS } from '../../src/config';
import { parseSave } from '../../src/core/Save';
import { alignScore, angleDelta } from '../../src/interact/alignScore';
import { verticalFov } from '../../src/player/fov';
import { OPEN_QUESTIONS, REQUIRED_CLUES } from '../../src/story/chapter1/clues';
import { TEXTS } from '../../src/story/chapter1/texts.hu';
import { initialStory } from '../../src/story/StoryMachine';
import { CLUE_IDS } from '../../src/story/types';

const rad = (d: number) => (d * Math.PI) / 180;

describe('fotóillesztés', () => {
  const t = { position: { x: 4.4, z: 8.3 }, yaw: rad(359), pitch: 0, posTolerance: 0.35, angleTolerance: rad(6) };
  it('pontos helyen 1', () => expect(alignScore({ x: 4.4, z: 8.3, yaw: rad(359), pitch: 0 }, t)).toEqual({ score: 1, aligned: true }));
  it('tűrésen kívül nem illeszkedik', () => {
    expect(alignScore({ x: 4.8, z: 8.3, yaw: rad(359), pitch: 0 }, t).aligned).toBe(false);
    expect(alignScore({ x: 4.4, z: 8.3, yaw: rad(359), pitch: rad(7) }, t).aligned).toBe(false);
  });
  it('359 és 1 fok között 2 fok van', () => {
    expect(angleDelta(rad(359), rad(1))).toBeCloseTo(rad(2));
    expect(alignScore({ x: 4.4, z: 8.3, yaw: rad(1), pitch: 0 }, t).aligned).toBe(true);
  });
});

describe('mentés', () => {
  const good = {
    version: 1, chapter: 1, story: initialStory(), openDoors: ['front'], savedAt: '2026-12-25T10:00:00Z',
    player: { x: 6, y: 0, z: 28, yaw: 0, pitch: 0 },
  };
  it('az ép mentés betöltődik', () => expect(parseSave(JSON.stringify(good))).toEqual(good));
  it.each([
    ['üres', null], ['nem JSON', '{oops'], ['null', 'null'],
    ['más verzió', JSON.stringify({ ...good, version: 2 })],
    ['ismeretlen lépés', JSON.stringify({ ...good, story: { ...good.story, beat: 'x' } })],
    ['hiányzó játékos', JSON.stringify({ ...good, player: undefined })],
  ])('%s: új játék', (_n, raw) => expect(parseSave(raw)).toBeNull());
});

describe('adatok', () => {
  it('a helyiségek hézag és átfedés nélkül kitöltik a házat', () => {
    for (let x = 0.25; x < HOUSE.width; x += 0.5) for (let z = 0.25; z < HOUSE.depth; z += 0.5) {
      expect(ROOMS.filter((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1), `${x}, ${z}`).toHaveLength(1);
    }
  });
  it('minden ajtó falon van', () => {
    for (const d of DOORS.filter((d) => d.id !== 'cellar')) {
      const onWall = ROOMS.some((r) => d.wall === 'x'
        ? (d.z === r.z0 || d.z === r.z1) && d.x - d.width / 2 >= r.x0 && d.x + d.width / 2 <= r.x1
        : (d.x === r.x0 || d.x === r.x1) && d.z - d.width / 2 >= r.z0 && d.z + d.width / 2 <= r.z1);
      expect(onWall, d.id).toBe(true);
    }
  });
  it('minden tárgy a házon belül van', () => {
    for (const p of Object.values(PLACEMENTS)) {
      expect(p.x > 0 && p.x < HOUSE.width && p.z > 0 && p.z < HOUSE.depth).toBe(true);
    }
  });
  it('minden nyomhoz, súgóhoz és kérdéshez van szöveg', () => {
    for (const c of CLUE_IDS) for (const k of ['say', 'note']) expect(TEXTS[`clue.${c}.${k}`], c).toBeTruthy();
    for (const c of REQUIRED_CLUES) expect(TEXTS[`hint.${c}`], c).toBeTruthy();
    for (const q of OPEN_QUESTIONS) expect(TEXTS[q.id], q.id).toBeTruthy();
  });
  it('vízszintes 90 fok 16:9 képarányon kb. 58,7 fok függőleges', () => expect(verticalFov(90, 16 / 9)).toBeCloseTo(58.72, 1));
});

it('a böngészős tesztek szimulált egérzárat használnak, hogy ne fogják meg a Windows egerét', () => {
  const files = import.meta.glob<string>(['../e2e/**/*.spec.ts', '../perf/**/*.spec.ts'], { query: '?raw', import: 'default', eager: true });
  expect(Object.keys(files).length).toBeGreaterThan(0);
  for (const [name, code] of Object.entries(files)) {
    expect(code, name).toMatch(/import \{[^}]*\btest\b[^}]*\} from '\.{1,2}\/(e2e\/)?fixtures'/);
    expect(code, name).not.toMatch(/from '@playwright\/test'/);
  }
});

it('a src/story nem importál three-t', () => {
  const files = import.meta.glob<string>('../../src/story/**/*.ts', { query: '?raw', import: 'default', eager: true });
  expect(Object.keys(files).length).toBeGreaterThan(3);
  for (const [name, code] of Object.entries(files)) expect(code, name).not.toMatch(/from ['"]three/);
});

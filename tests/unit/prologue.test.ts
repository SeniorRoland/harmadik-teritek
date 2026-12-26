import { describe, expect, it } from 'vitest';
import { PROLOGUE as P } from '../../src/config';
import { Prologue, type PrologueEffect, type PrologueInput } from '../../src/sequences/Prologue';
import { TEXTS } from '../../src/story/chapter1/texts.hu';
import { readingTime } from '../../src/ui/SubtitleQueue';
import { roadCenter } from '../../src/world/road';

const EAST = -Math.PI / 2, WEST = Math.PI / 2;

function setup() {
  const said: string[] = [], effects: PrologueEffect[] = [];
  const p = new Prologue({ say: (id) => said.push(id), effect: (e) => effects.push(e) });
  const at: PrologueInput = { x: P.stop.x, z: P.stop.z + P.exit.side, yaw: EAST, throttle: 0, talking: false };
  const run = (seconds: number, throttle = 0) => { for (let i = 0; i < Math.round(seconds * 20); i++) p.update(0.05, { ...at, throttle }); };
  p.start();
  const drive = () => run(P.drive.cruise + P.drive.brake + 0.1);
  const outside = () => { drive(); for (const t of [1, -1, 1]) { run(1.5, t); run(1); } run(4); p.act(); run(2); };
  const placed = () => { outside(); at.x = P.stop.x - P.trunk.back - 1; at.z = 0; at.yaw = EAST; run(0.1); p.act(); at.x = P.stop.x - 6; at.yaw = WEST; run(0.1); p.act(); };
  return { p, said, effects, at, run, drive, outside, placed };
}

describe('prológus', () => {
  it('fekete képről indul, kb. 45 mp vezetés után a falu határában áll meg', () => {
    const s = setup();
    expect(s.p.darkness).toBe(1);
    s.run(4);
    expect([s.p.phase, s.p.darkness]).toEqual(['drive', 0]);
    expect(s.p.car.speed).toBeCloseTo(P.drive.speed);
    s.run(P.drive.cruise + P.drive.brake - 5);
    expect(s.p.phase).toBe('drive');
    s.run(1.2);
    expect([s.p.phase, s.p.car.speed]).toEqual(['stuck', 0]);
    expect(s.p.car.x).toBeCloseTo(P.stop.x);
    expect(s.p.car.z).toBeCloseTo(P.stop.z);
  });
  it('vezetés közben kiderül, mikor van, ki Dani, hová tart, és hogy a nagyapja nem tud róla', () => {
    const s = setup(), lines = Object.entries(P.intro);
    s.drive();
    expect(s.said).toEqual(['prologue.when', 'prologue.who', 'prologue.where', 'prologue.why', 'prologue.surprise']);
    // Egyik mondat sem torlódik a következőre, és az elakadásig mind elolvasható.
    lines.forEach(([id, at], i) => {
      const end = at + readingTime(TEXTS[`prologue.${id}`]!);
      expect(end, id).toBeLessThanOrEqual(lines[i + 1]?.[1] ?? P.drive.cruise + P.drive.brake);
    });
  });
  it('az autó végig az úton halad, ugrás nélkül', () => {
    const s = setup();
    let { x } = s.p.car;
    for (let i = 0; i < (P.drive.cruise + P.drive.brake) * 20; i++) {
      s.run(0.05);
      expect(s.p.car.x - x).toBeGreaterThanOrEqual(0);
      expect(s.p.car.x - x).toBeLessThan(P.drive.speed * 0.05 + 0.01);
      expect(Math.abs(s.p.car.z - roadCenter(s.p.car.x))).toBeLessThan(0.3);
      x = s.p.car.x;
    }
  });
  it('három próba után adja fel; a túl rövid gáz nem számít, próbálkozás közben pörög a kerék és billeg az autó', () => {
    const s = setup();
    s.drive();
    s.said.length = 0;
    s.run(0.3, 1); s.run(1);
    expect(s.p.attempts).toBe(0);
    s.run(0.8, 1);
    expect(s.p.car.spin).toBeGreaterThan(0.5);
    expect(s.p.car.x).not.toBeCloseTo(P.stop.x, 3);
    s.run(0.5, 1); s.run(1);
    expect([s.p.attempts, s.said]).toEqual([1, ['prologue.tryAgain']]);
    s.run(6, -1);
    expect(s.p.attempts, 'nyomva tartva is csak egy próba').toBe(2);
    s.run(1); s.run(1.5, 1); s.run(1);
    expect(s.p.attempts).toBe(3);
    expect(s.p.prompt).toBeUndefined();
    s.run(4);
    expect(s.said).toEqual(['prologue.tryAgain', 'prologue.giveUp']);
    expect([s.p.phase, s.p.prompt]).toEqual(['exit', 'action.getOut']);
  });
  it('ha a játékos nem nyom semmit, Dani magától próbálkozik', () => {
    const s = setup();
    s.drive();
    s.run(60);
    expect(s.p.phase).toBe('exit');
  });
  it('kiszállás, elővétel a csomagtartóból, letevés az autó mögött', () => {
    const s = setup();
    s.outside();
    expect([s.p.phase, s.p.seated, s.p.darkness]).toEqual(['trunk', false, 0]);
    expect(s.effects).toEqual(['stall', 'getOut']);
    expect(s.p.prompt, 'az ajtónál állva még nincs mit elővenni').toBeUndefined();
    s.at.x = P.stop.x - P.trunk.back - 1; s.at.z = 0; s.at.yaw = WEST; s.run(0.1);
    expect(s.p.prompt, 'háttal állva sem').toBeUndefined();
    s.at.yaw = EAST; s.run(0.1);
    expect(s.p.prompt).toBe('action.takeTriangle');
    s.p.act(); s.run(0.1);
    expect([s.p.phase, s.p.prompt]).toEqual(['carry', undefined]);
    s.at.x = P.stop.x - 6; s.run(0.1);
    expect(s.p.prompt).toBe('action.putTriangle');
    s.p.act();
    expect(s.effects.at(-1)).toBe('putTriangle');
  });
  it('ezután csippan a telefon, megjön az SMS, elolvasás után gyalog indul, és vált a kép', () => {
    const s = setup();
    s.placed();
    s.run(P.beepAfter + 0.1);
    expect(s.effects.at(-1)).toBe('beep');
    expect(s.p.phone).toBe(0);
    s.run(P.phoneAfter + P.phoneRaise + 0.1);
    expect([s.p.phase, s.p.phone, s.p.frozen]).toEqual(['sms', 1, true]);
    s.p.act();
    expect(s.p.phase, 'az első pillanatban még nem csukható be').toBe('sms');
    s.run(P.readAtLeast); s.p.act(); s.run(1);
    expect([s.p.phase, s.p.phone, s.p.frozen, s.said.slice(-2)]).toEqual(['walk', 0, false, ['prologue.invited', 'prologue.onFoot']]);
    s.at.x = P.stop.x + P.leaveAt + 0.1; s.at.talking = true; s.run(2);
    expect(s.p.phase, 'amíg Dani beszél, nem vált a kép').toBe('walk');
    s.at.talking = false; s.run(P.cut / 2);
    expect(s.p.darkness).toBeGreaterThan(0.3);
    s.run(P.cut);
    expect([s.p.phase, s.p.darkness, s.p.title, s.p.frozen]).toEqual(['title', 1, true, true]);
    s.run(P.title);
    expect(s.effects.at(-1)).toBe('arrive');
    expect(s.p.title, 'a cím a képpel együtt halványul el').toBe(true);
    s.run(P.open + 0.1);
    expect([s.p.phase, s.p.darkness]).toEqual(['off', 0]);
    expect(s.p.title).toBe(false);
  });
  it('az elakadásjelző nélkül is megjön az SMS, és nem lehet előle elmenni', () => {
    const s = setup();
    s.outside();
    s.at.x = P.stop.x + P.leaveAt + 1;
    s.run(P.beepAfter + P.phoneAfter + 0.3);
    expect(s.p.phase).toBe('sms');
  });
  it('átugorni csak az autóban lehet, és rögtön az utcára visz', () => {
    const s = setup();
    s.run(5); s.p.skip(); s.run(P.cut + 0.1);
    expect(s.effects).toEqual(['arrive']);
    const t = setup();
    t.outside(); t.p.skip(); t.run(2);
    expect(t.p.phase).toBe('trunk');
  });
});

import { describe, expect, it } from 'vitest';
import { HUNTER as H, PLAYER } from '../../src/config';
import { createHunter, exitDoors, hears, sees, stepHunter, type Hunter, type Noise, type Orders, type Quarry } from '../../src/story/chapter3/hunter';
import { Floor } from '../../src/world/characters/navigate';
import { createWalk, goAround, stepWalk } from '../../src/world/characters/walk';
import { roomAt } from '../../src/world/rooms';
import { World } from '../../src/world/World';

const world = new World(), floor = new Floor(), DT = 0.1;
const far = { x: 99, z: 99 };
const quarry = (x: number, z: number, more: Partial<Quarry> = {}): Quarry => ({ x, z, phone: false, hidden: false, outside: false, ...more });

describe('érzékek', () => {
  const at = { x: 0, z: 0 };
  it.each([['crouch', 1.4, 1.6], ['walk', 3.9, 4.1], ['fast', 7.9, 8.1], ['door', 5.9, 6.1]] as const)('%s: a megadott távolságig hallja', (kind, near, away) => {
    expect(hears(at, { kind, x: near, z: 0, muffled: false })).toBe(true);
    expect(hears(at, { kind, x: away, z: 0, muffled: false })).toBe(false);
  });
  it('falon át közelebbről, a guggolva járást sehogy', () => {
    expect(hears(at, { kind: 'walk', x: 1.9, z: 0, muffled: true })).toBe(true);
    expect(hears(at, { kind: 'walk', x: 2.1, z: 0, muffled: true })).toBe(false);
    expect(hears(at, { kind: 'crouch', x: 0.5, z: 0, muffled: true })).toBe(false);
  });
  it('100 fokban, 5 méterig lát, égő telefonnal kétszer olyan messzire', () => {
    const clear = () => true;
    expect(sees(at, 0, quarry(0, 4.9), clear)).toBe(true);
    expect(sees(at, 0, quarry(0, 5.1), clear)).toBe(false);
    expect(sees(at, 0, quarry(0, 9.9, { phone: true }), clear)).toBe(true);
    expect(sees(at, 0, quarry(2 * Math.sin(0.85), 2 * Math.cos(0.85)), clear)).toBe(true);
    expect(sees(at, 0, quarry(2 * Math.sin(0.9), 2 * Math.cos(0.9)), clear)).toBe(false);
    expect(sees(at, 0, quarry(0, -2), clear)).toBe(false);
    // Karnyújtásnyiról hátulról is észreveszi, de falon át akkor sem.
    expect(sees(at, 0, quarry(0, -1), clear)).toBe(true);
    expect(sees(at, 0, quarry(0, -1), () => false)).toBe(false);
  });
  it('falon át, és aki a szekrényben van, azt nem látja', () => {
    expect(sees(at, 0, quarry(0, 2), () => false)).toBe(false);
    expect(sees(at, 0, quarry(0, 2, { hidden: true }), () => true)).toBe(false);
  });
});

describe('útkeresés', () => {
  it('minden megállóhoz és a pinceajtóhoz el lehet jutni', () => {
    for (const p of [...H.route.map((s) => s.at), ...Object.values(H.at)]) {
      const path = floor.route({ x: 4, z: 0.8 }, p);
      expect(path.length, JSON.stringify(p)).toBeGreaterThan(0);
      expect(Math.hypot(path.at(-1)!.x - p.x, path.at(-1)!.z - p.z), JSON.stringify(p)).toBeLessThan(0.12);
    }
  });
  it('az út sehol sem vág át falon vagy bútoron', () => {
    const path = floor.route({ x: 4, z: 0.8 }, { x: 10.5, z: 6.5 });
    let from = { x: 4, z: 0.8 };
    for (const to of path) { expect(floor.clear(from, to)).toBe(true); from = to; }
  });
  it('aki a bejárat felőli ajtóban áll, elzárja az utat; aki mellette, nem', () => {
    expect(floor.leaves({ x: 9, z: 6.5 }, { x: 7, z: 6.5 })).toBe(false);
    expect(floor.leaves({ x: 9, z: 6.5 }, { x: 8.5, z: 8 })).toBe(true);
    expect(floor.leaves({ x: 9, z: 6.5 }, { x: 5.6, z: 4.8 })).toBe(true);
  });
  it('a kijárat ajtói helyiségenként', () => {
    expect(exitDoors('pantry')).toEqual(['kitchen-pantry', 'hall-kitchen', 'front']);
    expect(exitDoors('bedroom')).toEqual(['hall-bedroom', 'front']);
    expect(exitDoors('hall')).toEqual(['front']);
  });
});

/** Az alak a valódi alaprajzon jár, ajtók és modell nélkül. */
class Night {
  readonly hunter: Hunter;
  readonly walk = createWalk(H.at.cellar.x, H.at.cellar.z, 0);
  orders!: Orders;
  time = 0;
  caught = 0;
  chair = false;
  peak = 0;
  readonly rooms = new Set<string>();
  constructor(seed: number, public player: Quarry) { this.hunter = createHunter(seed); }
  clear = () => { const { walk: w, player: p } = this; return !world.blocked(w.x, w.z, p.x, p.z, 1.5); };
  step(noise?: Omit<Noise, 'muffled'>) {
    const { walk } = this;
    this.orders = stepHunter(this.hunter, {
      dt: DT, x: walk.x, z: walk.z, yaw: walk.yaw, arrived: walk.path.length === 0, player: this.player, clear: this.clear, lit: () => true, chairUp: () => this.chair,
      noise: noise && { ...noise, muffled: world.blocked(walk.x, walk.z, noise.x, noise.z, 1.5) },
    }, floor);
    if (this.orders.path) walk.path = [...this.orders.path];
    walk.pace = this.orders.pace;
    stepWalk(walk, DT, this.player.hidden || this.player.outside ? far : this.player, this.orders.face);
    goAround(walk, DT, this.player, (a, b) => floor.clear(a, b));
    if (this.orders.acts.some((a) => a.type === 'caught')) { this.caught++; this.player = quarry(6, 11, { outside: true }); }
    if (this.orders.acts.some((a) => a.type === 'chair')) this.chair = true;
    this.peak = Math.max(this.peak, this.orders.climb);
    this.rooms.add(roomAt(walk.x, walk.z));
    this.time += DT;
  }
  until(done: () => boolean, limit: number) { const from = this.time; while (!done() && this.time - from < limit) this.step(); return this.time - from; }
}

describe('az alak esze', () => {
  const away = quarry(30, 30, { hidden: true });
  it('zavartalanul végigjárja a házat, és 4 percen belül lemegy', () => {
    const n = new Night(1, away);
    n.until(() => n.hunter.state === 'gone', 400);
    expect(n.hunter.state).toBe('gone');
    expect(n.time).toBeLessThan(H.limit);
    for (const r of ['hall', 'living', 'bedroom', 'kitchen', 'bath', 'pantry']) expect(n.rooms.has(r), r).toBe(true);
  });
  it('útközben egyszer felállítja a széket; ha már áll, nem tér ki érte', () => {
    const n = new Night(1, away);
    n.until(() => n.chair, 200);
    expect(n.chair).toBe(true);
    const from = n.time;
    n.until(() => n.hunter.state === 'gone', 400);
    const again = new Night(1, away);
    again.chair = true;
    again.until(() => again.hunter.state === 'gone', 400);
    expect(again.time).toBeLessThan(n.time);
    expect(from).toBeGreaterThan(10);
  });
  describe('ha Dani a padláson van', () => {
    const up = (x: number, z: number, more: Partial<Quarry> = {}) => quarry(x, z, { above: true, ...more });
    it('benéz a nyíláson, és aki a sötét végén, a kéménynél guggol, azt nem veszi észre', () => {
      const n = new Night(5, up(0.6, 5.6));
      n.clear = () => true;
      n.until(() => n.hunter.state === 'gone', 400);
      expect(n.peak).toBe(1);
      expect(n.hunter.alarm).toBe(0);
      expect(n.caught).toBe(0);
      expect(n.time).toBeLessThan(H.limit);
    });
    it('akit meglát, azt hat másodpercig nézi, lemegy, és nem kapja el', () => {
      const n = new Night(5, up(4, 4.8, { phone: true }));
      n.clear = () => true;
      n.until(() => n.hunter.alarm > 0, 60);
      expect(n.orders.stare).toBe(true);
      const looked = n.until(() => n.orders.climb < 1, 20);
      expect(looked).toBeGreaterThan(H.peek.stare - 0.2);
      expect(looked).toBeLessThan(H.peek.stare + 0.5);
      n.until(() => n.hunter.state === 'gone', 400);
      expect(n.caught).toBe(0);
      expect(n.time).toBeLessThan(H.limit);
    });
    it('lentről nem látja, és nem is éri el', () => {
      const n = new Night(6, up(6, 6.1, { phone: true }));
      n.clear = () => true;
      n.step();
      n.until(() => n.orders.climb > 0, 60);
      expect(n.hunter.alarm).toBe(0);
      expect(n.caught).toBe(0);
    });
    it('terelés közben is fel lehet menekülni: benéz érte, és minden éjszaka véget ér', () => {
      for (let seed = 1; seed <= 60; seed++) {
        const n = new Night(seed, quarry(6, 7.6)), back = 20 + seed;
        n.until(() => n.hunter.state === 'herd', 60);
        n.player = up(3 + (seed % 6), 4.6, { phone: seed % 2 === 0 });
        n.clear = () => true;
        n.until(() => n.hunter.state === 'gone', back);
        // Néha lejön, néha fent marad; az alak egyszer mászik fel.
        if (seed % 3 === 0 && n.orders.climb === 0) n.player = quarry(6, 6.25);
        n.until(() => n.hunter.state === 'gone', 400);
        expect(n.hunter.state, `${seed}`).toBe('gone');
        expect(n.time, `${seed}`).toBeLessThan(H.limit);
        expect(n.peak, `${seed}`).toBe(1);
        expect(n.caught, `${seed}`).toBeLessThanOrEqual(1);
      }
    });
    it('aki épp a létrán jön le, azt megvárja', () => {
      const n = new Night(7, up(6, 5.5));
      n.until(() => n.hunter.state === 'peek' && n.walk.path.length === 0 && n.hunter.sent, 60);
      n.player = quarry(6, 6.25, { climbing: true });
      for (let i = 0; i < 60; i++) n.step();
      expect(n.orders.climb).toBe(0);
      expect(n.caught).toBe(0);
    });
  });
  it('zajra megáll, elakad a légzése, a hang felé fordul, majd megnyugszik', () => {
    const n = new Night(2, away);
    n.until(() => roomAt(n.walk.x, n.walk.z) === 'hall', 60);
    n.step({ kind: 'fast', x: 6, z: n.walk.z + 4 });
    expect(n.hunter.state).toBe('listen');
    expect(n.orders.breathing).toBe(false);
    n.until(() => n.hunter.state !== 'listen', 10);
    expect(n.hunter.state).toBe('walk');
    n.step();
    expect(n.orders.breathing).toBe(true);
  });
  it('második zajra odamegy, körülnéz, aztán folytatja az útját', () => {
    const n = new Night(3, away);
    n.until(() => roomAt(n.walk.x, n.walk.z) === 'hall', 60);
    n.step({ kind: 'fast', x: 8.5, z: 6.5 });
    for (let i = 0; i < 15; i++) n.step();
    n.step({ kind: 'fast', x: 8.5, z: 6.5 });
    n.until(() => n.hunter.state === 'inspect', 6);
    n.until(() => n.hunter.state !== 'inspect', 40);
    expect(Math.hypot(n.walk.x - 8.5, n.walk.z - 6.5)).toBeLessThan(1);
    expect(n.hunter.state).toBe('walk');
  });
  it('akit lát, azt tereli, és ha beéri, egyszer kiteszi, aztán hazamegy', () => {
    const n = new Night(4, quarry(6.2, 5.2));
    n.until(() => n.caught > 0, 60);
    expect(n.caught).toBe(1);
    n.until(() => n.hunter.state === 'gone', 60);
    expect(n.hunter.state).toBe('gone');
    expect(n.caught).toBe(1);
  });
  it('ha nem látja tovább, 8 mp után figyel, majd jár', () => {
    const n = new Night(5, quarry(6.2, 6.8));
    n.until(() => n.hunter.state === 'herd', 60);
    n.player = quarry(30, 30);
    const t = n.until(() => n.hunter.state !== 'herd', 20);
    expect(t).toBeGreaterThan(H.lose - 1);
    expect(t).toBeLessThan(H.lose + 1);
    expect(n.hunter.state).toBe('listen');
    n.until(() => n.hunter.state === 'walk', 10);
    expect(n.hunter.state).toBe('walk');
  });
  it('akit látott elbújni, annál megáll és vár, de nem nyúl érte', () => {
    const n = new Night(6, quarry(8.9, 5.3));
    n.until(() => n.hunter.state === 'herd', 90);
    n.player = quarry(8.9, 4.36, { hidden: true });
    n.until(() => n.hunter.state === 'guard' && n.walk.path.length === 0, 20);
    expect(Math.hypot(n.walk.x - H.at.wardrobe.x, n.walk.z - H.at.wardrobe.z)).toBeLessThan(0.2);
    n.until(() => n.hunter.state !== 'guard', 20);
    expect(n.hunter.state).toBe('walk');
    expect(n.caught).toBe(0);
  });
  it('aki kimegy előle, azt nem követi: az ajtóból nézi, aztán becsukja', () => {
    const n = new Night(7, quarry(6, 7.5));
    n.until(() => n.hunter.state === 'herd', 60);
    n.player = quarry(6, 11, { outside: true });
    let shut = false;
    for (let i = 0; i < 300 && !shut; i++) { n.step(); shut = n.orders.acts.some((a) => a.type === 'door' && a.id === 'front' && !a.open); expect(roomAt(n.walk.x, n.walk.z)).not.toBe('outside'); }
    expect(shut).toBe(true);
  });
  it('a bejáratnál kitárja az ajtót, és nem áll az útba', () => {
    const n = new Night(8, away);
    n.until(() => n.orders?.acts.some((a) => a.type === 'door' && a.id === 'front' && a.open) ?? false, 240);
    expect(n.orders.acts).toContainEqual({ type: 'door', id: 'front', open: true });
    expect(floor.leaves({ x: 6, z: 5 }, n.walk)).toBe(true);
  });
});

describe('véletlen éjszakák', () => {
  /** Kapkodó játékos: véletlen helyekre siet, néha megáll, elbújik vagy lámpát gyújt. */
  function play(seed: number) {
    let s = seed * 7919 + 1;
    const random = () => (s = (s * 48271) % 2147483647) / 2147483647;
    const spots = [{ x: 2.6, z: 7.5 }, { x: 0.9, z: 4.4 }, { x: 6, z: 7 }, { x: 6.2, z: 4.8 }, { x: 9.6, z: 7.6 }, { x: 8.2, z: 5.6 }, { x: 7.2, z: 2 }, { x: 10.3, z: 2 }, { x: 4.2, z: 1.9 }];
    const n = new Night(seed, quarry(6, 6.6)), me = createWalk(6, 6.6, 0);
    let rest = 2, fast = false, trapped = 0, worst = 0, fleeing = false, escaped = false;
    while (n.hunter.state !== 'gone' && n.time < 300) {
      let noise: Omit<Noise, 'muffled'> | undefined;
      if (!n.player.outside) {
        // Minden harmadik a kiút felé fut, amikor meglátják.
        if (seed % 3 === 0 && n.hunter.state === 'herd') {
          if (Math.hypot(me.x - 6, me.z - 8.6) < 0.4) { n.player = quarry(6, 11, { outside: true }); escaped = true; n.step(); continue; }
          if (!fleeing) me.path = [...floor.route(me, { x: 6, z: 8.6 })];
          fleeing = fast = true;
        } else fleeing = false;
        if (me.path.length === 0 && (rest -= DT) < 0) {
          rest = random() * 12;
          fast = random() < 0.4;
          me.path = [...floor.route(me, spots[Math.floor(random() * spots.length)]!)];
        }
        const { x, z } = me;
        me.pace = fast ? PLAYER.fastSpeed : PLAYER.walkSpeed;
        me.haste = 5;
        stepWalk(me, DT, n.walk);
        goAround(me, DT, n.walk, (a, b) => floor.clear(a, b));
        if (me.x !== x || me.z !== z) noise = { kind: fast ? 'fast' : 'walk', x: me.x, z: me.z };
        n.player = quarry(me.x, me.z, { phone: seed % 2 === 0 });
      }
      n.step(noise);
      const { walk: w, player: p } = n;
      // Aki már karnyújtásnyira van, azt ki is teszi: ott nem zár el semmit.
      const shut = n.hunter.state === 'herd' && !p.outside && Math.hypot(w.x - p.x, w.z - p.z) > H.close && !floor.leaves(p, w);
      trapped = shut ? trapped + DT : 0;
      worst = Math.max(worst, trapped);
    }
    return { time: n.time, worst, caught: n.caught, escaped };
  }
  it('1000 éjszaka mindegyike 4 percen belül véget ér, és tereléskor nem zárja el a kiutat', () => {
    let longest = 0, worst = 0, caught = 0, escaped = 0;
    for (let seed = 1; seed <= 1000; seed++) { const r = play(seed); longest = Math.max(longest, r.time); worst = Math.max(worst, r.worst); caught += r.caught; escaped += Number(r.escaped); }
    console.log(`leghosszabb ${longest.toFixed(0)} mp, elzárva legfeljebb ${worst.toFixed(1)} mp, kitéve ${caught}, kiszökött ${escaped}`);
    expect(longest).toBeLessThan(H.limit);
    // Az ajtón átlépni elkerülhetetlen, megállni benne nem.
    expect(worst).toBeLessThan(8);
  }, 60_000);
});

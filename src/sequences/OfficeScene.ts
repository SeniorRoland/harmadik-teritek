import { MathUtils } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER4 as C, MINE as M } from '../config';
import { Conversation } from '../interact/Conversation';
import { CAUGHT, CRASH, OFFICE_TALK } from '../story/chapter4/dialogue';
import type { Story4Event, Story4State } from '../story/chapter4/types';
import type { Choice } from '../ui/Choices';
import type { Door } from '../world/Door';
import type { World } from '../world/World';
import { type MineGabor, NOBODY } from './MineGabor';
import { Speech, type SpeechOutput } from './Speech';

export interface OfficeHost {
  readonly world: World;
  readonly audio: AudioEngine;
  readonly subtitles: SpeechOutput;
  state(): Story4State | undefined;
  send(event: Story4Event): void;
  busy(on: boolean): void;
  show(list: readonly Choice[], selected: number): void;
}

const { gabor: G } = C, { rails: R } = M, CART = R.carts[0][0], TOWER = { x: M.tower.x, y: 1.6, z: M.tower.z };
/** Hol áll meg a csille az ütközőbaknál. */
export const CRASHED = R.bumper + C.crashed;

/** SPEC-4 8.5: Gábor az ajtóban, a beszélgetés, és a csattanás, amely kicsalja. */
export class OfficeScene {
  readonly conversation: Conversation;
  private readonly speech: Speech;
  private readonly door: Door;
  /** A beszélgetés vége óta eltelt idő; negatív, amíg tart. */
  private after = -1;
  private last = 0;
  /** Hol tart az érkezése: még el sem indult, az ajtóhoz tart, nyitja, belép, beszél. */
  private stage: 'none' | 'coming' | 'opening' | 'entering' | 'talk' = 'none';
  private opened = 0;
  private out = false;

  constructor(private readonly host: OfficeHost, private readonly gabor: MineGabor) {
    this.door = host.world.mine.doors.find((d) => d.id === 'mine-container')!;
    this.speech = new Speech(host.subtitles);
    this.conversation = new Conversation(this.speech, {
      known: () => host.state() ?? { clues: [], asked: [] },
      answered: (id) => host.send({ type: 'question:answered', id }),
      show: (list, selected) => host.show(list, selected),
      closed: () => { this.after = 0; },
    }, true);
  }

  /** Amíg el nem mehet, nem járhat, de körülnézhet. Az ajtó nyílásáig még szabad. */
  get active(): boolean { const s = this.host.state(); return s?.beat === 'gabor' && !s.flags['free'] && this.stage !== 'none' && this.stage !== 'coming'; }

  begin(s: Story4State): void {
    this.speech.clear();
    this.conversation.close();
    this.after = -1;
    this.last = 0;
    this.stage = 'none';
    this.opened = 0;
    this.out = false;
    this.host.world.mine.moveCart(s.flags['crashed'] === true ? CRASHED : CART);
  }

  press(code: string): void { if (this.conversation.active) this.conversation.press(code); else if (code === 'KeyE' || code === 'Mouse0') this.speech.skip(); }

  /** Kívülről jön: az ajtóhoz lép, kinyitja, és csak a kitárt ajtón lép be. Aki épp az ajtónál áll, annak a küszöb előtt marad. */
  private arrive(dt: number, player: { x: number; z: number }): void {
    const { door, gabor, host } = this, who = gabor.who!, far = Math.hypot(G.at.x - player.x, G.at.z - player.z), there = who.walk.path.length === 0;
    if (this.stage === 'none') {
      const at = !door.isOpen && far < G.near ? G.wait : G.from;
      gabor.place(at.x, at.z, Math.atan2(G.at.x - at.x, G.at.z - at.z));
      if (at === G.from) who.go(G.wait);
      this.stage = 'coming';
    } else if (this.stage === 'coming' && there) {
      host.busy(true);
      door.swing(true);
      this.stage = 'opening';
    } else if (this.stage === 'opening' && (this.opened += dt) >= G.opening) {
      who.go({ x: G.at.x, z: far < G.room ? G.step : G.at.z });
      this.stage = 'entering';
    } else if (this.stage === 'entering' && there) {
      this.stage = 'talk';
      this.speech.play(CAUGHT);
    }
  }

  update(dt: number, s: Story4State, player: { x: number; z: number; y: number }, eye: { x: number; y: number; z: number }): void {
    if (s.beat !== 'gabor') return;
    const { host, gabor } = this, { who } = gabor, { audio, world } = host;
    if (!who) return;
    if (this.stage !== 'talk') this.arrive(dt, player);
    const here = this.stage === 'talk';
    this.speech.update(dt);
    if (here && this.after < 0 && !this.conversation.active && !this.speech.busy) this.conversation.open(OFFICE_TALK);
    this.conversation.update();
    if (this.after < 0) who.lookAt = this.stage === 'coming' ? undefined : eye;
    else {
      const { last } = this, now = this.last = this.after += dt, reached = (at: number) => last < at && now >= at;
      if (reached(G.roll)) audio.play('cart_roll', { at: { x: CART, y: 0.4, z: R.z } });
      if (now >= G.roll && now <= G.crash) world.mine.moveCart(MathUtils.lerp(CART, CRASHED, ((now - G.roll) / (G.crash - G.roll)) ** 1.6));
      if (reached(G.crash)) { world.mine.moveCart(CRASHED); audio.play('cart_crash', { at: { x: R.bumper, y: 0.6, z: R.z } }); host.send({ type: 'crash' }); }
      if (now >= G.crash + G.turn) who.lookAt = this.out ? undefined : TOWER;
      if (reached(G.crash + G.speak)) this.speech.play(CRASH);
      if (!this.out && now > G.crash + G.speak + 0.2 && who.walk.turning === 0 && !who.speaking) { this.out = true; who.lookAt = undefined; who.go(...G.out); }
      if (this.out && !this.speech.busy && !s.flags['free'] && who.walk.path.length < G.out.length) { host.busy(false); host.send({ type: 'gabor:out' }); }
    }
    gabor.show(true);
    gabor.swing = this.out && who.walk.path.length === 0 ? Math.sin(now(this.after)) * C.chase.sweep.angle : 0;
    // Befelé jövet nem áll meg Dani előtt: a helye úgy van kiszámolva, hogy elférjenek.
    gabor.update(dt, here ? player : NOBODY);
    const { beam } = C.chase, inside = who.walk.z > M.container.z0 - 0.8;
    gabor.shine({ from: beam.from, to: C.chase.sight.distance, halfAngle: (C.chase.sight.angleDeg * Math.PI) / 360, level: inside ? 0 : beam.level });
    gabor.haloOn = true;
  }
}
const now = (t: number): number => t * C.chase.sweep.rate;

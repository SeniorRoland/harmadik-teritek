import { MathUtils, Vector3 } from 'three';
import { CHAPTER2 as C, CHARACTER, DECOR, LIGHTS, FIGURES, GABOR as G, GROUND, PLOW, SPEAKERS } from '../config';
import { DIALOGUES, offered } from '../story/chapter2/dialogues';
import { ASK, HELLO } from '../story/chapter2/scenes';
import { TEXTS2 } from '../story/chapter2/texts.hu';
import type { Story2State } from '../story/chapter2/types';
import { type Figure, loadFigure } from '../world/characters/loadFigure';
import { type Point, turnBetween } from '../world/characters/walk';
import type { Door } from '../world/Door';
import { Plow } from '../world/Plow';
import { OUTSIDE, roomAt } from '../world/rooms';
import { CAR_LIGHT } from '../world/streetLight';
import type { Chapter2Host } from './Chapter2Stage';
import { stepFigure } from './doorway';
import type { Speech } from './Speech';

/** Gábor útja: az autóban ül, kiszáll, a házhoz tart, az ajtónál áll, bemegy, a tűz előtt vár, kérdezhető, ő kérdez, távozik, beszáll. */
type Phase = 'away' | 'seated' | 'alight' | 'toDoor' | 'door' | 'hello' | 'toFire' | 'fire' | 'greet' | 'wait' | 'ask' | 'leaving' | 'board' | 'driving';
const PARKED = -80;
const BELL = { x: DECOR.bell.x, y: 2.2, z: DECOR.bell.z - 0.35 } as const;
const BACK: readonly Point[] = [...G.toDoor, ...G.toFire].reverse();
/** Ilyenkor az autóval együtt mozog. */
const RIDING: readonly Phase[] = ['seated', 'alight', 'board', 'driving'];
const PRESENT: readonly Phase[] = ['toDoor', 'door', 'hello', 'toFire', 'fire', 'greet', 'wait', 'ask', 'leaving'];

/** 8.4: a hókotró, Gábor látogatása és távozása. Marci bácsi búcsúja a `Chapter2Stage` dolga. */
export class GaborStage {
  who: Figure | undefined;
  phase: Phase = 'away';
  readonly plow: Plow;
  private time = 0;
  private rung = 0;
  private steps = 0;
  /** Mikor kell újrarajzolni a valódi árnyékát, melyik fénynél volt utoljára, és volt-e a nappaliban. */
  private shadowIn = 0;
  private shadowOf: 'fire' | 'lamp' = 'fire';
  private lodged = false;
  private rest: readonly Point[] = [];
  /** Hányszor nézett már a dolgozószoba ajtajára, és meddig néz még. */
  private glances = 0;
  private glancing = 0;
  private hum = -1;
  private faded = false;
  private readonly ride = { x: 0, y: GROUND.level, z: 0, yaw: 0, time: 0 };
  /** Beszálláskor ennyivel állt el az autó oldalától. */
  private askew = 0;
  private readonly out = new Vector3();
  private readonly front: Door;
  private readonly study = new Vector3(G.study.x, G.study.y, G.study.z);
  private readonly motor = new Vector3();

  constructor(private readonly host: Chapter2Host, private readonly speech: Speech) {
    this.plow = new Plow(host.world.surfaces);
    this.front = host.world.doors.find((d) => d.id === 'front')!;
  }

  async load(): Promise<void> {
    const [who] = await Promise.all([loadFigure('gabor'), this.plow.load()]), { world, eye } = this.host;
    this.who = who;
    who.dim = G.dim;
    // Egyszer beáll az ajtóba, hogy az anyagai a végleges árnyalóval forduljanak le.
    who.place(C.door.x, C.door.z, Math.PI);
    who.update(0, eye, world.probes, world.shownLamps());
    this.arrange();
  }

  /** Kezdéskor és betöltéskor a helyére áll. */
  begin({ beat, clues, flags, asked }: Story2State): void {
    const here = beat === 'gabor', met = clues.includes('heard');
    this.phase = !here || !met ? 'away' : flags['gaborIn'] ? 'wait' : 'seated';
    this.time = this.rung = this.glancing = 0;
    this.glances = G.glanceAfter.filter((n) => asked.filter((id) => id.startsWith('g.')).length >= n).length;
    this.rest = [];
    this.faded = false;
    this.plow.hide();
    if (this.phase !== 'away') this.plow.park();
    this.arrange();
    const { gaborPrints } = this.host.world, was = beat === 'aloneAgain' || beat === 'lamp';
    gaborPrints.clear();
    if (this.phase === 'wait' || was) gaborPrints.trail(G.toDoor, FIGURES.gabor.stride);
    if (was) gaborPrints.trail([...G.toDoor].reverse(), FIGURES.gabor.stride);
  }

  /** A fejezet után: sem ő, sem a hókotró nincs ott. */
  leave(): void {
    this.phase = 'away';
    this.plow.hide();
    this.arrange();
  }

  /** A hókotró elindul az utcán. */
  arrive(): void {
    this.phase = 'seated';
    this.plow.arrive();
    this.host.subtitles.say('caption.plow');
    this.arrange();
  }

  /** Akivel most beszélni lehet. */
  person({ clues, asked }: Story2State): Point | undefined {
    return this.who && this.phase === 'wait' && offered(DIALOGUES.gabor, clues, asked).length ? this.who.walk : undefined;
  }

  spoke(text: string): void {
    const { who } = this;
    if (!who) return;
    who.speak(text, SPEAKERS.gabor.pace);
    this.host.audio.speak(text, SPEAKERS.gabor, who.eye);
    if (text === TEXTS2['gabor.ask.3']) this.glance();
  }

  /** `marci`: ennyire van már kint a kapunál Marci bácsi; `undefined`, ha elment. `asked`: a megválaszolt kérdések. */
  update(dt: number, sequence: string | undefined, marci: number | undefined, state: Story2State): void {
    const { plow, host } = this;
    this.time += dt;
    plow.update(dt, host.eye, host.steady());
    this.roar();
    if (sequence === 'leave' && this.phase === 'wait') { this.speech.play(ASK); this.next('ask'); }
    if (this.phase === 'seated' && plow.phase === 'parked' && (marci === undefined || marci > G.crossFrom)) this.getOut();
    if (this.who && RIDING.includes(this.phase)) this.sit(this.who, dt);
    if (this.phase === 'driving') this.driveOff();
    if (this.who && PRESENT.includes(this.phase)) this.play(this.who, dt, state);
  }

  private play(who: Figure, dt: number, state: Story2State): void {
    const { host, speech } = this, { world, audio, eye } = host, arrived = who.walk.path.length === 0;
    const distance = Math.hypot(who.walk.x - eye.x, who.walk.z - eye.z), outside = roomAt(eye.x, eye.z) === OUTSIDE;
    switch (this.phase) {
      case 'toDoor':
        // Aki kint elé megy, azt ott helyben köszönti.
        if (outside && who.walk.z < G.meet.before && distance < G.meet.yard && !speech.busy) {
          this.rest = [...who.walk.path];
          who.go();
          this.hello();
        } else if (arrived) { this.rest = []; this.rung = 0; this.next('door'); }
        break;
      case 'door': {
        if (speech.busy) break;
        const open = this.front.isOpen;
        if ((distance < G.meet.door && (open || outside)) || (open && this.time > G.meet.patience)) { this.hello(); break; }
        if (!open && this.time >= this.rung * G.ringEvery) { this.rung++; audio.play('doorbell', { at: BELL }); host.subtitles.say('caption.doorbell'); }
        break;
      }
      case 'hello':
        if (!speech.busy) { who.go(...this.rest, ...G.toFire); this.next('toFire'); }
        break;
      case 'toFire':
        if (arrived) this.next('fire');
        break;
      case 'fire':
        if (speech.busy || ((distance > G.talk.near || outside) && this.time < G.talk.patience)) break;
        speech.play(HELLO.fire);
        this.next('greet');
        break;
      case 'greet':
        if (speech.busy) break;
        this.next('wait');
        host.finish('visit');
        break;
      case 'wait': {
        const n = G.glanceAfter[this.glances];
        if (n !== undefined && state.asked.filter((id) => id.startsWith('g.')).length >= n) this.glance();
        break;
      }
      case 'ask':
        if (speech.busy) break;
        this.goBack(who);
        this.next('leaving');
        break;
      case 'leaving':
        // Dani akkor mondja ki, amit megfigyelt, amikor Gábor már kint jár.
        if (who.walk.z > G.papersFrom && !speech.busy) host.send({ type: 'clue:found', id: 'papers' });
        if (who.walk.path.length <= 1) this.plow.door = 1;
        if (!arrived) break;
        // Háttal az ülésnek fordul, onnan ül be.
        this.askew = turnBetween(this.plow.yaw + Math.PI / 2, who.walk.yaw);
        if (who.walk.speed > 0 || Math.abs(this.askew) > G.exit.aligned) break;
        this.next('board');
        this.arrange();
        return;
      case 'away': case 'seated': case 'alight': case 'board': case 'driving': break;
    }

    this.glancing = Math.max(0, this.glancing - dt);
    who.lookAt = this.glancing > 0 ? this.study : who.walk.path.length > 0 ? undefined : this.phase === 'leaving' ? this.out : eye;
    if (this.phase === 'toDoor' && this.plow.door > 0 && this.time > G.exit.shut) this.shut();
    stepFigure(world, who, eye, dt);
    if (this.phase === 'toFire' && who.walk.z < C.shutBehind && this.front.isOpen && eye.z < C.shutBehind) this.front.toggle();
    this.shade(who, dt);
    world.gaborPrints.update(who.walk.x, who.walk.z, who.strides);
    CAR_LIGHT.walkers.value[1]!.set(who.walk.x, who.walk.z, who.eye.y - who.object.position.y + 0.12, 1);
    const steps = Math.floor(who.strides);
    if (steps === this.steps) return;
    this.steps = steps;
    audio.play(roomAt(who.walk.x, who.walk.z) === OUTSIDE ? 'npc_snow' : 'npc_wood', { at: who.object.position, rate: G.stepRate });
  }

  /** A nappaliban a tűz és a lámpa valódi árnyékot vet rá: felváltva frissülnek, különben a fény átsütne rajta. */
  private shade(who: Figure, dt: number): void {
    const { world } = this.host, there = roomAt(who.walk.x, who.walk.z) === LIGHTS.lamp.room;
    if (there !== this.lodged) { this.lodged = there; world.shadowsDirty = true; }
    if (!there || (this.shadowIn -= dt) > 0) return;
    this.shadowIn = CHARACTER.shadowInterval[who.speaking || who.walk.speed > 0 || who.walk.turning > 0 ? 'moving' : 'still'];
    world.movedShadow = this.shadowOf = this.shadowOf === 'fire' ? 'lamp' : 'fire';
  }

  private getOut(): void {
    if (!this.who) return;
    this.next('alight');
    this.plow.door = 1;
    this.arrange();
  }

  /** Az autóban ül, kiszáll vagy beszáll. */
  private sit(who: Figure, dt: number): void {
    const { plow, ride, host: { world, eye } } = this, { lead, time, shut } = G.exit, d = PLOW.dash;
    ride.x = plow.x; ride.z = plow.z;
    ride.yaw = plow.yaw + (this.phase === 'board' ? this.askew * Math.max(0, 1 - this.time) : 0);
    ride.time = this.phase === 'alight' ? MathUtils.clamp(this.time - lead, 0, time) : this.phase === 'board' ? Math.max(0, time - this.time) : 0;
    if (this.phase === 'alight' && this.time - lead >= time) {
      const at = plow.place(PLOW.stand);
      who.glow.level = 0;
      who.dim = G.dim;
      who.stand(at.x, at.z, plow.yaw + Math.PI / 2);
      who.go(plow.place(PLOW.round), ...G.toDoor);
      this.next('toDoor');
      this.arrange();
      this.steps = Math.floor(who.strides);
      return;
    }
    if (this.phase === 'board' && this.time > time && plow.door > 0) this.shut();
    if (this.phase === 'board' && this.time > time + shut) { this.next('driving'); this.arrange(); plow.leave(); }
    const face = plow.place(d);
    who.glow.at.set(face.x, GROUND.level + d.y, face.z);
    who.glow.color.set(d.color);
    who.glow.level = MathUtils.lerp(d.driving, d.open, plow.opened);
    who.dim = G.cabin;
    // Amíg vár, a kormány mögül is Danit nézi.
    who.lookAt = this.phase === 'seated' && plow.phase === 'parked' ? eye : undefined;
    who.sit(ride);
    who.update(dt, eye, world.probes, world.shownLamps());
  }

  /** Becsapja az autó ajtaját. */
  private shut(): void {
    this.plow.door = 0;
    this.host.audio.play('car_door', { at: this.motor, volume: G.doorVolume });
  }

  private goBack(who: Figure): void {
    const { plow } = this, away = plow.place({ x: PLOW.stand.x + 20, z: PLOW.stand.z });
    this.out.set(away.x, GROUND.level + 1.7, away.z);
    who.go(...BACK.slice(1), plow.place(PLOW.round), plow.place(PLOW.stand));
  }

  private hello(): void { this.speech.play(HELLO.door); this.next('hello'); }

  /** A dolgozószoba ajtajára néz. */
  private glance(): void { this.glances++; this.glancing = G.glance; }

  private driveOff(): void {
    const { plow, host } = this;
    if (!this.faded && plow.phase === 'leaving' && plow.x < G.fadeAt) { this.faded = true; host.subtitles.say('caption.engineOff'); }
    if (!plow.gone || this.speech.busy) return;
    // A nyom a fejezet végéhez kell: ha közben nem szólhatott, most szól.
    if (!host.known('papers')) { host.send({ type: 'clue:found', id: 'papers' }); return; }
    this.phase = 'away';
    host.finish('leave');
  }

  /** A motor hangja: menet közben magasabb. Mellette a falióra nem hallatszik. */
  private roar(): void {
    const { plow, host: { audio } } = this, level = plow.gone ? 0 : 1 + plow.speed;
    if (level > 0) audio.moveLoop('plow_loop', this.motor.set(plow.x, GROUND.level + 1, plow.z));
    if (Math.abs(level - this.hum) < 0.1 && (level > 0) === (this.hum > 0)) return;
    if ((level > 0) !== (this.hum > 0)) audio.setLoop('clock_loop', level > 0 ? G.clock : 1, 2);
    this.hum = level;
    const { idle, drive } = PLOW.engine;
    audio.setLoop('plow_loop', level > 0 ? 1 : 0, 0.6, idle + ((drive - idle) * plow.speed) / PLOW.cruise);
  }

  private next(phase: Phase): void { this.phase = phase; this.time = 0; }

  private arrange(): void {
    const { who, phase, plow } = this, { figures } = this.host.world, on = PRESENT.includes(phase);
    for (const body of [...plow.bodies, ...(who ? [who] : [])]) {
      const there = body === who ? on : phase !== 'away', at = figures.indexOf(body);
      if (there && at < 0) figures.push(body);
      if (!there && at >= 0) figures.splice(at, 1);
    }
    CAR_LIGHT.walkers.value[1]!.w = 0;
    if (!who) return;
    if (!on) { if (!RIDING.includes(phase)) who.object.position.y = PARKED; return; }
    const at = G.toFire[G.toFire.length - 1]!;
    if (phase === 'wait') who.place(at.x, at.z, Math.PI / 2);
    this.steps = Math.floor(who.strides);
  }
}

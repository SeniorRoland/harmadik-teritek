import { MathUtils, Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER5, CHARACTER, FIGURES, GABOR as G, GROUND, PLOW, SPEAKERS, YARD } from '../config';
import type { Figure } from '../world/characters/loadFigure';
import { type Point, turnBetween } from '../world/characters/walk';
import type { Plow } from '../world/Plow';
import { OUTSIDE, roomAt } from '../world/rooms';
import { CAR_LIGHT } from '../world/streetLight';
import type { World } from '../world/World';
import { stepFigure } from './doorway';
import { rideAlong } from './rideAlong';
import type { Speech } from './Speech';

const C = CHAPTER5.gabor;
/** Ide kerül, amikor már nincs jelen. */
const PARKED = -80;

export interface StreetHost {
  readonly world: World;
  readonly audio: AudioEngine;
  readonly eye: Vector3;
  steady(): boolean;
  /** Elindult, és az utolsó mondata óta eltelt egy kis idő. */
  left(): void;
}
type Phase = 'away' | 'inside' | 'flee' | 'shout' | 'toPlow' | 'board' | 'drive';

/** SPEC-5 8.1: Gábor kirohan az égő házból, a kapuban megáll, odakiált Daninak, aztán az autóhoz fut, és elhajt. */
export class StreetScene {
  phase: Phase = 'away';
  private who: Figure | undefined;
  private plow: Plow | undefined;
  private time = 0;
  private askew = 0;
  private steps = 0;
  private hum = -1;
  private told = false;
  /** Elhangzott-e már, amit Daninak kiált. */
  private said = false;
  /** A kiáltás után ezen az úton fut tovább. */
  private readonly rest: Point[] = [];
  private readonly ride = { x: 0, y: GROUND.level, z: 0, yaw: 0, time: 0 };
  private readonly out = new Vector3();
  private readonly motor = new Vector3();

  constructor(private readonly host: StreetHost, private readonly speech: Speech) {}

  /** Már betöltött szereplővel és autóval: a helyükre állnak. */
  begin(who: Figure | undefined, plow: Plow): void {
    if (!who) return;
    const { world, eye } = this.host, { at } = C;
    this.who = who;
    this.plow = plow;
    this.told = this.said = false;
    plow.park();
    who.glow.level = 0;
    who.dim = C.dim;
    who.place(at.x, at.z, MathUtils.degToRad(at.yawDeg));
    who.walk.pace = FIGURES.gabor.run.pace;
    who.walk.haste = C.haste;
    who.lookAt = undefined;
    who.update(0, eye, world.probes, world.shownLamps());
    world.figures.push(...plow.bodies, who);
    this.steps = Math.floor(who.strides);
    this.next('inside');
  }

  /** Eltűnik, a hókotróval együtt. */
  leave(): void {
    const { who, plow, host: { world, audio } } = this;
    this.phase = 'away';
    if (!who || !plow) return;
    for (const body of [...plow.bodies, who]) { const i = world.figures.indexOf(body); if (i >= 0) world.figures.splice(i, 1); }
    plow.hide();
    who.go();
    who.object.position.y = PARKED;
    CAR_LIGHT.walkers.value[1]!.w = 0;
    audio.setLoop('plow_loop', 0, 0.6);
    this.hum = -1;
  }

  update(dt: number): void {
    const { who, plow, host: { eye, steady } } = this;
    if (!who || !plow || this.phase === 'away') return;
    this.time += dt;
    plow.update(dt, eye, steady());
    this.roar(plow);
    if (this.phase === 'board' || this.phase === 'drive') this.drive(who, plow, dt); else this.run(who, plow, dt);
  }

  private run(who: Figure, plow: Plow, dt: number): void {
    const { world, audio, eye } = this.host, { walk } = who;
    switch (this.phase) {
      case 'inside':
        if (Math.hypot(YARD.gate.x - eye.x, YARD.gate.z - eye.z) > C.notice && this.time < C.patience) return;
        who.go(...C.toGate);
        this.next('flee');
        break;
      case 'flee':
        // Akibe az udvaron belefut, arra ott kiált rá.
        if (walk.path.length && !(walk.blocked && roomAt(walk.x, walk.z) === OUTSIDE && Math.hypot(walk.x - eye.x, walk.z - eye.z) < CHARACTER.stopAhead)) break;
        this.rest.length = 0;
        this.rest.push(...walk.path, ...C.toPlow);
        who.go();
        this.said = Math.hypot(walk.x - eye.x, walk.z - eye.z) > C.hear;
        if (this.said) this.toPlow(who, plow); else { this.speech.play([{ who: 'gabor', textId: 'arrive.gabor' }]); this.next('shout'); }
        break;
      case 'shout':
        if (this.said && !who.speaking && this.time > C.stop) this.toPlow(who, plow);
        break;
      case 'toPlow':
        if (walk.path.length <= 1) plow.door = 1;
        // Háttal az ülésnek fordul, onnan ül be.
        this.askew = turnBetween(plow.yaw + Math.PI / 2, walk.yaw);
        if (walk.path.length || walk.speed > 0 || Math.abs(this.askew) > G.exit.aligned) break;
        world.figures.splice(world.figures.indexOf(who), 1);
        CAR_LIGHT.walkers.value[1]!.w = 0;
        this.next('board');
        return;
      default: break;
    }
    who.lookAt = this.phase === 'shout' ? eye : this.phase === 'toPlow' && !walk.path.length ? this.out : undefined;
    // Futtában nem várja ki, amíg elállnak előle: kikerüli.
    if (walk.blocked && this.phase !== 'shout') walk.waited = Math.max(walk.waited ?? 0, CHARACTER.patience - C.blocked);
    stepFigure(world, who, eye, dt);
    CAR_LIGHT.walkers.value[1]!.set(walk.x, walk.z, who.eye.y - who.object.position.y + 0.12, 1);
    const steps = Math.floor(who.strides);
    if (steps !== this.steps) audio.play(roomAt(walk.x, walk.z) === OUTSIDE ? 'npc_snow' : 'npc_wood', { at: who.object.position, rate: G.stepRate });
    this.steps = steps;
  }

  /** Rohan tovább az autóhoz. */
  private toPlow(who: Figure, plow: Plow): void {
    const away = plow.place({ x: PLOW.stand.x + 20, z: PLOW.stand.z });
    this.out.set(away.x, GROUND.level + 1.7, away.z);
    who.go(...this.rest, plow.place(PLOW.round), plow.place(PLOW.stand));
    this.next('toPlow');
  }

  private drive(who: Figure, plow: Plow, dt: number): void {
    const { host: { world, audio, eye, left } } = this, { time, shut } = G.exit, boarding = this.phase === 'board';
    if (boarding && this.time > time && plow.door > 0) { plow.door = 0; audio.play('car_door', { at: this.motor, volume: G.doorVolume }); }
    if (boarding && this.time > time + shut) { this.next('drive'); plow.leave(); }
    who.lookAt = undefined;
    rideAlong(who, plow, this.ride, this.phase === 'board' ? Math.max(0, time - this.time) : 0, this.phase === 'board' ? this.askew * Math.max(0, 1 - this.time) : 0);
    who.update(dt, eye, world.probes, world.shownLamps());
    if (this.phase === 'drive' && !this.told && this.time > C.after) { this.told = true; left(); }
    if (this.phase === 'drive' && plow.gone) this.leave();
  }

  spoke(text: string): void {
    const { who, host: { audio } } = this;
    this.said = true;
    who?.speak(text, SPEAKERS.gaborShout.pace);
    audio.speak(text, SPEAKERS.gaborShout, who?.eye, true);
  }
  hush(): void { if (this.phase !== 'away') this.who?.speak('', 1); }

  /** A motor hangja: menet közben magasabb. */
  private roar(plow: Plow): void {
    const { audio } = this.host, level = 1 + plow.speed, { idle, drive } = PLOW.engine;
    audio.moveLoop('plow_loop', this.motor.set(plow.x, GROUND.level + 1, plow.z));
    if (Math.abs(level - this.hum) < 0.1) return;
    this.hum = level;
    audio.setLoop('plow_loop', 1, 0.6, idle + ((drive - idle) * plow.speed) / PLOW.cruise);
  }

  private next(phase: Phase): void { this.phase = phase; this.time = 0; }
}

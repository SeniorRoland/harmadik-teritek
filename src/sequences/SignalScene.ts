import { MathUtils, Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER4 as C, MINE as M } from '../config';
import { listening } from '../story/chapter4/machine';
import { ALIVE, rounds, SIGNALS, tapTimes } from '../story/chapter4/puzzles/signals';
import { TEXTS4 } from '../story/chapter4/texts.hu';
import type { Story4Event, Story4State } from '../story/chapter4/types';
import { type Point, turnBetween } from '../world/characters/walk';
import { TORCH } from '../world/mine/doorLight';
import type { Door } from '../world/Door';
import type { World } from '../world/World';
import type { Beam, MineGabor } from './MineGabor';

export interface SignalHost {
  readonly world: World;
  readonly audio: AudioEngine;
  readonly eye: { x: number; y: number; z: number };
  yaw(): number;
  pitch(): number;
  send(event: Story4Event): void;
  /** A hókotró még nem indult el. */
  waiting(): boolean;
  /** Gábor már akkor feladta, amikor Dani még kint volt. */
  quits(): boolean;
  talking(): boolean;
  /** Gábor mondata, és Dani gondolata. */
  line(text: string): void;
  think(text: string): void;
  /** A még ki nem írt feliratok elmaradnak. */
  interrupt(): void;
  /** Gábor a hókotróhoz ért. */
  boards(): void;
  /** Út az udvaron, az akadályok közt. */
  way(from: Point, to: Point): Point[];
}

const { signal: S, chase: K, end: E, visit: V } = C, { torch: T } = C.pumps.gabor, SHELTER = M.doors.find((d) => d.id === 'mine-compressor')!, TAPS = tapTimes(SIGNALS[ALIVE]), COS = Math.cos(MathUtils.degToRad(S.board.angleDeg)), { signals: B } = M;
const BEAM: Beam = { from: K.beam.from, to: K.sight.distance, halfAngle: MathUtils.degToRad(K.sight.angleDeg / 2), level: K.beam.level };

type Phase = 'none' | 'come' | 'look' | 'leave';
/** Mi történik az ajtónál; mindegyik megvárja, amíg az előző mondat véget ér. */
const PLEA = ['rattle', 'bolt.1', 'bolt.1.after', 'bolt.2', 'bolt.2.after', 'rattle', 'bolt.3', 'leave', 'bolt.3.after'] as const;
/** Dani ezeket csak gondolja: semmilyen hang nem jár velük. */
export const SILENT: ReadonlySet<string> = new Set(['bolt.warn', ...PLEA.filter((p) => p.endsWith('.after'))].map((id) => TEXTS4[id]!));

/** SPEC-4 8.6–8.7: Gábor az ajtóig jön, bevilágít, aztán feladja; a cső végén megszólal a kopogás; a jó jel mellett a pöttyök az ütésekkel együtt jelennek meg. */
export class SignalScene {
  /** Hány koppanás szólt eddig. */
  taps = 0;
  private last = 0;
  private solved = false;
  private phase: Phase = 'none';
  private time = 0;
  /** Hol tart a `PLEA`, és mennyi csend van még a következőig. */
  private step = 0;
  private wait = 0;
  /** A kinti lámpa fénye a helyiségben, 0..1. */
  torch = 0;
  private readonly from = new Vector3();

  constructor(private readonly host: SignalHost, private readonly gabor: MineGabor) {}

  begin(s: Story4State): void {
    this.solved = s.clues.includes('signals');
    this.last = s.beat === 'end' ? s.beatSeconds : s.armedSeconds;
    this.phase = 'none';
    this.time = this.step = this.wait = 0;
    this.door.bolted = false;
    this.shade();
    this.taps = 0;
    this.host.world.mine.lightDots(0);
  }

  private get door(): Door { return this.shelter ??= this.host.world.mine.doors.find((d) => d.id === SHELTER.id)!; }
  private shelter: Door | undefined;
  /** Amíg Gábor odajön és ott áll, az ajtó csukva marad. */
  get holds(): boolean { return this.phase === 'come' || this.phase === 'look'; }
  get bolted(): boolean { return this.door.bolted; }
  /** Dani rátolja, illetve elhúzza a reteszt. */
  bolt(on: boolean): void {
    const { door } = this;
    if (door.bolted === on) return;
    if (on) door.close();
    door.bolted = on;
    this.host.audio.play('lock_turn', { at: { x: door.x, y: 1, z: door.z } });
  }
  private shade(): void { this.torch = TORCH.at.value.w = 0; }

  update(dt: number, s: Story4State): void {
    const { host, solved } = this, { mine } = host.world;
    if (s.beat === 'end') { this.dark(s.beatSeconds); return; }
    if (s.beat !== 'signal') return;
    if (!s.flags['plowGone'] && host.waiting()) this.visit(dt);
    else if (this.torch > 0) this.shade();
    const now = s.armedSeconds;
    this.solved = s.clues.includes('signals');
    if (this.solved !== solved) this.last = 0;
    const was = this.last;
    this.last = now;
    if (now <= was) return;
    if (this.solved) {
      let lit = 0;
      for (const at of TAPS) { if (now >= S.again + at) lit++; if (was < S.again + at && now >= S.again + at) this.tap(); }
      mine.lightDots(lit);
      return;
    }
    const start = S.knock + (rounds(now) - 1) * S.every;
    if (now >= S.knock) for (const at of TAPS) if (was < start + at && now >= start + at) this.tap();
    if (!s.flags['signalsSeen'] && listening(s) && this.facing()) host.send({ type: 'signals:seen' });
  }
  private tap(): void { this.taps++; this.host.audio.play('knock_near', { at: S.pipe, volume: S.volume }); }

  /** A fekete képen még három koppanás. */
  private dark(now: number): void {
    const was = this.last <= now ? this.last : 0;
    for (let i = 0; i < E.knocks; i++) { const at = E.knock + i * C.pumps.knocks.every; if (was < at && now >= at) this.tap(); }
    this.last = now;
  }

  /** Gábor odajön az ajtóhoz, keresi Danit, aztán visszamegy a hókotróhoz. A visszautat csak addig játssza végig, amíg Dani látja. */
  private visit(dt: number): void {
    const { host, gabor } = this, { who } = gabor, { eye, world } = host;
    // Aki itt töltötte be a játékot, annál Gábor már az autónál jár.
    if (!who || !who.object.visible) { this.shade(); host.boards(); return; }
    const { walk } = who, { rate, side, up, turn } = V.sway;
    if (this.phase === 'none') this.next(host.quits() ? 'leave' : 'come');
    const arrived = !walk.path.length && walk.speed < 0.05, now = this.time += dt;
    let swing = 0, sway = 0;
    if (this.holds && this.door.isOpen) this.door.close();
    if (this.phase === 'come') {
      if (Math.hypot(walk.x - SHELTER.x, walk.z - SHELTER.z) < V.last) this.bolt(true);
      if (arrived && now > dt) this.next('look');
    }
    else if (this.phase === 'look') {
      const gap = turnBetween(walk.yaw, Math.PI / 2), step = K.sweep.turn * dt;
      walk.yaw += MathUtils.clamp(gap, -step, step);
      walk.turning = Math.abs(gap) > 0.15 ? 1 : 0;
      sway = Math.min(1, now);
      swing = Math.sin(now * rate) * turn;
    } else if (arrived && now > dt) { this.shade(); host.boards(); return; }
    else if (Math.hypot(walk.x - SHELTER.x, walk.z - SHELTER.z) > V.lost && !world.sees(this.from.set(eye.x, eye.y, eye.z), who.eye)) { this.shade(); host.boards(); return; }
    if (this.phase !== 'come') this.plead(dt);
    gabor.swing = MathUtils.damp(gabor.swing, swing, K.sweep.follow, dt);
    gabor.show(true);
    gabor.update(dt);
    gabor.shine(BEAM);
    // A lámpát a kezében mozgatja, ezért a réseken bejutó csíkok is vándorolnak.
    const aim = walk.yaw + gabor.swing, sin = Math.sin(aim), cos = Math.cos(aim);
    this.torch = 1;
    TORCH.at.value.set(walk.x + sin * T.ahead - cos * T.aside, who.object.position.y + T.height + Math.sin(now * rate * 0.7) * up * sway, walk.z + cos * T.ahead + sin * T.aside + Math.sin(now * rate) * side * sway, this.torch);
    TORCH.dir.value.set(sin, 0, cos);
  }
  /** Rángatja az ajtót, és beszél; Dani csak magában válaszol. */
  private plead(dt: number): void {
    const { host } = this, what = PLEA[this.step];
    if (!this.step && this.phase === 'leave') return;
    if (!what || host.talking() || (this.wait -= dt) > 0) return;
    this.step++;
    this.wait = V.hush;
    if (what === 'rattle') { host.audio.play('door_locked', { at: { x: SHELTER.x, y: 1, z: SHELTER.z } }); this.wait = V.rattle; }
    else if (what === 'leave') { this.next('leave'); this.wait = 0; }
    else if (what.endsWith('.after')) host.think(TEXTS4[what]!);
    else host.line(TEXTS4[what]!);
  }
  private next(phase: Phase): void {
    const { walk } = this.gabor.who!;
    this.phase = phase;
    this.time = 0;
    this.gabor.who!.lookAt = undefined;
    if (phase === 'look') return;
    if (phase === 'come') { this.host.interrupt(); this.host.think(TEXTS4['bolt.warn']!); }
    const leave = phase === 'leave';
    walk.path = this.host.way(walk, leave ? K.plow : V.stand);
    walk.pace = leave ? K.pace.leave : K.pace.approach;
  }

  /** A táblára néz, közelről. */
  private facing(): boolean {
    const { eye } = this.host, x = B.x - eye.x, y = B.y + B.h / 2 - eye.y, z = M.compressor.z0 + M.compressor.wall - eye.z, far = Math.hypot(x, y, z), yaw = this.host.yaw(), pitch = this.host.pitch(), flat = Math.cos(pitch);
    return far < S.board.near && (-Math.sin(yaw) * flat * x + Math.sin(pitch) * y - Math.cos(yaw) * flat * z) / far > COS;
  }
}

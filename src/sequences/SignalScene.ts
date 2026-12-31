import { MathUtils, Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER4 as C, MINE as M } from '../config';
import { listening } from '../story/chapter4/machine';
import { ALIVE, rounds, SIGNALS, tapTimes } from '../story/chapter4/puzzles/signals';
import type { Story4Event, Story4State } from '../story/chapter4/types';
import type { Point } from '../world/characters/walk';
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
  /** Gábor a hókotróhoz ért. */
  boards(): void;
  /** Út az udvaron, az akadályok közt. */
  way(from: Point, to: Point): Point[];
}

const { signal: S, chase: K, end: E } = C, TAPS = tapTimes(SIGNALS[ALIVE]), COS = Math.cos(MathUtils.degToRad(S.board.angleDeg)), { signals: B } = M;
const BEAM: Beam = { from: K.beam.from, to: K.sight.distance, halfAngle: MathUtils.degToRad(K.sight.angleDeg / 2), level: K.beam.level };

/** SPEC-4 8.6–8.7: Gábor feladja, a cső végén pedig megszólal a kopogás; a jó jel mellett a pöttyök az ütésekkel együtt jelennek meg. */
export class SignalScene {
  /** Hány koppanás szólt eddig. */
  taps = 0;
  private last = 0;
  private solved = false;
  private leaving = false;
  private readonly from = new Vector3();

  constructor(private readonly host: SignalHost, private readonly gabor: MineGabor) {}

  begin(s: Story4State): void {
    this.solved = s.clues.includes('signals');
    this.last = s.beat === 'end' ? s.beatSeconds : s.armedSeconds;
    this.leaving = false;
    this.taps = 0;
    this.host.world.mine.lightDots(0);
  }

  update(dt: number, s: Story4State): void {
    const { host, solved } = this, { mine } = host.world;
    if (s.beat === 'end') { this.dark(s.beatSeconds); return; }
    if (s.beat !== 'signal') return;
    if (!s.flags['plowGone'] && host.waiting()) this.giveUp(dt);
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

  /** Gábor visszamegy a hókotróhoz. Csak addig játssza végig, amíg Dani látja. */
  private giveUp(dt: number): void {
    const { host, gabor } = this, { who } = gabor, { eye } = host;
    if (!who || !who.object.visible || !host.world.sees(this.from.set(eye.x, eye.y, eye.z), who.eye)) { host.boards(); return; }
    const { walk } = who;
    if (!this.leaving) { this.leaving = true; walk.path = host.way(walk, K.plow); walk.pace = K.pace.leave; who.lookAt = undefined; }
    else if (!walk.path.length && walk.speed < 0.05) { host.boards(); return; }
    gabor.swing = MathUtils.damp(gabor.swing, 0, K.sweep.follow, dt);
    gabor.show(true);
    gabor.update(dt);
    gabor.shine(BEAM);
  }

  /** A táblára néz, közelről. */
  private facing(): boolean {
    const { eye } = this.host, x = B.x - eye.x, y = B.y + B.h / 2 - eye.y, z = M.compressor.z0 + M.compressor.wall - eye.z, far = Math.hypot(x, y, z), yaw = this.host.yaw(), pitch = this.host.pitch(), flat = Math.cos(pitch);
    return far < S.board.near && (-Math.sin(yaw) * flat * x + Math.sin(pitch) * y - Math.cos(yaw) * flat * z) / far > COS;
  }
}

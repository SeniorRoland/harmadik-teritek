import { BODY as B, FOOTPRINTS, PLAYER } from '../config';
import { turnBetween } from '../world/characters/walk';

export interface Foot {
  readonly side: 1 | -1;
  /** A talp közepe és iránya. */
  x: number; z: number; yaw: number;
  lift: number;
  /** Pozitív: a sarok emelkedik. */
  pitch: number;
  mode: 'planted' | 'swing' | 'timed';
}
interface FootState extends Foot { fromX: number; fromZ: number; fromYaw: number; fromLift: number; start: number; t: number }

export interface Motion { x: number; z: number; vx: number; vz: number; strides: number; strideLength: number; yaw: number; dt: number }

const smooth = (t: number): number => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * A lábak lépései. A talajon lévő talp nem csúszik: a lépések száma (`strides`) szerint lép, ugyanoda,
 * ahová a lábnyom és a lépés hangja kerül. Állva csak akkor lép, ha a test elfordult vagy odébb került fölötte.
 */
export class Gait {
  readonly feet: readonly Foot[];
  /** A csípő iránya: oldalazva a haladás felé fordul. */
  hipYaw = 0;
  private readonly state: readonly FootState[];
  private readonly goal = { x: 0, z: 0 };

  constructor() {
    const foot = (side: 1 | -1): FootState => ({ side, x: 1e6, z: 1e6, yaw: 0, lift: 0, pitch: 0, mode: 'planted', fromX: 0, fromZ: 0, fromYaw: 0, fromLift: 0, start: 0, t: 0 });
    this.feet = this.state = [foot(1), foot(-1)];
  }

  update(m: Motion): void {
    const speed = Math.hypot(m.vx, m.vz), moving = speed > B.movingSpeed;
    let want = m.yaw;
    if (moving) {
      let off = turnBetween(m.yaw, Math.atan2(-m.vx, -m.vz));
      // Hátrafelé nem fordul meg, csak hátralép.
      if (Math.abs(off) > B.backwardFrom) off -= Math.sign(off) * Math.PI;
      want += off * B.hipTurn;
    }
    this.hipYaw += turnBetween(this.hipYaw, want) * (1 - Math.exp(-B.hipRate * m.dt));
    for (const f of this.state) {
      if (Math.hypot(f.x - m.x, f.z - m.z) > B.lost) this.stand(f, m);
      if (moving) this.walk(f, m, speed); else this.rest(f, m);
      if (f.mode === 'timed') this.settle(f, m);
    }
  }

  /** A talp helye, ha a test `ahead` méterrel odébb lenne a haladás irányában. */
  private aim(f: Foot, m: Motion, ahead: number, speed: number): void {
    const s = Math.sin(this.hipYaw), c = Math.cos(this.hipYaw), k = speed > 0 ? ahead / speed : 0;
    this.goal.x = m.x + s * B.back + c * f.side * FOOTPRINTS.spread + m.vx * k;
    this.goal.z = m.z + c * B.back - s * f.side * FOOTPRINTS.spread + m.vz * k;
  }

  private stand(f: FootState, m: Motion): void {
    this.aim(f, m, 0, 0);
    Object.assign(f, this.goal);
    f.yaw = this.hipYaw = m.yaw;
    f.lift = f.pitch = 0;
    f.mode = 'planted';
  }

  private lead(f: FootState, start: number): void {
    f.fromX = f.x; f.fromZ = f.z; f.fromYaw = f.yaw; f.fromLift = f.lift;
    f.start = start;
    f.t = 0;
  }

  private move(f: FootState, t: number, height: number): void {
    const e = smooth(t);
    f.x = mix(f.fromX, this.goal.x, e);
    f.z = mix(f.fromZ, this.goal.z, e);
    f.yaw = f.fromYaw + turnBetween(f.fromYaw, this.hipYaw) * e;
    f.lift = Math.max(Math.sin(Math.PI * t) * height, f.fromLift * (1 - t));
  }

  private walk(f: FootState, m: Motion, speed: number): void {
    // Hátrálva a lábujj emelkedik el, nem a sarok; oldalazva a talp vízszintes marad.
    const along = -(m.vx * Math.sin(this.hipYaw) + m.vz * Math.cos(this.hipYaw)) / speed, roll = along > 0 ? along : along * B.backRoll;
    // 0: a test éppen a talp fölött van. A jobb láb a páros lépéseknél, mint a lábnyomoknál.
    const u = (((m.strides + (f.side === 1 ? 0 : 1)) % 2) + 2) % 2, brisk = Math.min(1, speed / PLAYER.walkSpeed);
    const hurry = Math.min(1, Math.max(0, (speed - PLAYER.walkSpeed) / (PLAYER.fastSpeed - PLAYER.walkSpeed)));
    const before = mix(B.before.walk, B.before.fast, hurry), after = mix(B.after.walk, B.after.fast, hurry), swing = 2 - before - after;
    if (u <= after || u >= 2 - before) {
      if (f.mode === 'swing') { f.mode = 'planted'; f.lift = 0; }
      if (f.mode === 'planted') f.pitch = u <= after ? B.toeOff * smooth(u / after) * brisk * roll : B.heelStrike * ((u - 2 + before) / before - 1) * brisk * roll;
      return;
    }
    const t = (u - after) / swing;
    if (f.mode !== 'swing') { this.lead(f, t); f.mode = 'swing'; }
    this.aim(f, m, (2 - u) * m.strideLength, speed);
    this.move(f, Math.min(1, (t - f.start) / (1 - f.start)), B.lift * brisk);
    f.pitch = mix(B.toeOff, -B.heelStrike, smooth(t)) * brisk * roll;
  }

  private rest(f: FootState, m: Motion): void {
    if (f.mode === 'swing') { this.lead(f, 0); f.mode = 'timed'; }
    if (f.mode === 'timed') return;
    f.pitch *= Math.exp(-B.settleRate * m.dt);
    this.aim(f, m, 0, 0);
    // Egyszerre csak az egyik láb emelkedik.
    if (this.state.some((o) => o.mode !== 'planted')) return;
    if (Math.hypot(f.x - this.goal.x, f.z - this.goal.z) < B.stepWhen.distance && Math.abs(turnBetween(f.yaw, this.hipYaw)) < B.stepWhen.turn) return;
    this.lead(f, 0);
    f.mode = 'timed';
  }

  private settle(f: FootState, m: Motion): void {
    f.t = Math.min(1, f.t + m.dt / B.stepTime);
    this.aim(f, m, 0, 0);
    this.move(f, f.t, B.lift * 0.6);
    f.pitch *= Math.exp(-B.settleRate * m.dt);
    if (f.t === 1) { f.mode = 'planted'; f.lift = 0; }
  }
}

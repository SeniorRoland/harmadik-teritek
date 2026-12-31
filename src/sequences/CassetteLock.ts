import { MathUtils, Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER4 as C, LOCK, MINE as M } from '../config';
import { DialLock } from '../story/chapter3/box';
import { CASSETTE_CODE, CASSETTE_START, toldCode } from '../story/chapter4/puzzles/cassette';
import type { Story4Event, Story4State } from '../story/chapter4/types';
import type { Cassette } from '../world/mine/Cassette';
import type { PhoneLight } from '../world/PhoneLight';

export interface CassetteHost {
  readonly audio: AudioEngine;
  readonly phone: PhoneLight;
  readonly cassette: Cassette;
  send(event: Story4Event): void;
  talking(): boolean;
  busy(on: boolean): void;
}

const { cassette: K } = C, { cassette: B } = M.office, AT = { x: B.x, y: B.y + B.dial.y, z: B.z };

/** SPEC-4 6.8: Ottó kazettája közelről. Hibás próbának nincs következménye: a két ismerős időpontról Dani megmondja, miért nem az. */
export class CassetteLock {
  readonly camera = new Vector3(AT.x, AT.y + K.view.up, AT.z + K.view.back);
  readonly pose = { yaw: 0, pitch: MathUtils.degToRad(K.view.pitchDeg) };
  blend = 0;
  private lock = new DialLock(CASSETTE_START, CASSETTE_CODE);
  private on = false;
  private near = 0;
  private wheel = 0;
  /** Mióta nem fordított a tárcsákon, és volt-e új próba. */
  private still = 0;
  private fresh = false;
  /** Mióta van nyitva; negatív, ha nem most nyílt ki. */
  private opened = -1;

  constructor(private readonly host: CassetteHost) {}

  get active(): boolean { return this.on || this.near > 0; }
  get dialing(): boolean { return this.on && !this.lock.open; }
  get digits(): readonly number[] { return this.lock.digits; }

  begin(s: Story4State): void {
    const open = s.flags['cassette'] === true;
    this.lock = new DialLock(open ? CASSETTE_CODE : CASSETTE_START, CASSETTE_CODE);
    this.on = this.fresh = false;
    this.near = this.blend = this.wheel = 0;
    this.opened = -1;
    this.host.cassette.set(this.lock.digits, open);
  }

  open(): void {
    this.on = true;
    this.host.busy(true);
    this.host.send({ type: 'cassette:looked' });
  }

  press(code: string): void {
    if (!this.dialing) return;
    if (code === 'KeyE' || code === 'Tab' || code === 'Mouse0') {
      this.on = false;
      if (this.fresh) { this.fresh = false; this.host.send({ type: 'cassette:tried', code: toldCode(this.lock.digits) }); }
    } else if (code === 'KeyD' || code === 'ArrowRight') this.step(1);
    else if (code === 'KeyA' || code === 'ArrowLeft') this.step(-1);
    else if (code === 'KeyW' || code === 'ArrowUp') this.roll(1);
    else if (code === 'KeyS' || code === 'ArrowDown') this.roll(-1);
  }
  scroll(delta: number): void {
    this.wheel = Math.sign(delta) === Math.sign(this.wheel) ? this.wheel + delta : delta;
    if (Math.abs(this.wheel) < LOCK.wheelStep || !this.dialing) return;
    this.roll(-Math.sign(this.wheel));
    this.wheel = 0;
  }

  private step(by: number): void { if (this.lock.move(by)) this.host.audio.play('dial_click', { at: AT, volume: 0.35, rate: 0.8 }); }
  private roll(by: number): void {
    if (!this.lock.turn(by)) return;
    this.still = 0;
    this.fresh = true;
    this.host.audio.play('dial_click', { at: AT });
    if (!this.lock.open) return;
    this.fresh = false;
    this.opened = 0;
    this.host.audio.play('box_open', { at: AT, delay: 0.12 });
    this.host.send({ type: 'cassette:opened' });
  }

  update(dt: number): void {
    const { host, lock } = this, was = this.near;
    // Ha megáll egy ismerős időpontnál, rögtön szól; a többi próba csak akkor számít, ha feladja.
    if (this.dialing && this.fresh && (this.still += dt) >= K.settle && !host.talking()) {
      const code = toldCode(lock.digits);
      if (code) { this.fresh = false; host.send({ type: 'cassette:tried', code }); }
    }
    if (this.opened >= 0 && (this.opened += dt) >= K.opened) { this.opened = -1; this.on = false; }
    this.near = MathUtils.clamp(was + (this.on ? dt : -dt) / K.blendTime, 0, 1);
    this.blend = MathUtils.smoothstep(this.near, 0, 1);
    if (was > 0 || this.on) host.phone.close = host.phone.soft = this.blend;
    if (was > 0 && this.near === 0) host.busy(false);
    host.cassette.update(dt, lock.digits, this.dialing ? lock.selected : -1, lock.open);
  }
}

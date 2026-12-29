import { MathUtils, Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER4 as C, MINE as M, SPEAKERS } from '../config';
import { listen, partOf, REQUIRED_PARTS, TAPE_PARTS, type TapePartId } from '../story/chapter4/puzzles/tape';
import { TEXTS4 } from '../story/chapter4/texts.hu';
import type { Story4Event, Story4State } from '../story/chapter4/types';
import type { KeyMode } from '../ui/keyHints';
import type { SpokenLine } from '../ui/Subtitles';
import type { Machines } from '../world/mine/Machines';
import type { PhoneLight } from '../world/PhoneLight';

export interface RecorderHost {
  readonly audio: AudioEngine;
  readonly phone: PhoneLight;
  readonly machines: Machines;
  send(event: Story4Event): void;
  talking(): boolean;
  busy(on: boolean): void;
  /** Tekerés: −1 vissza, 1 előre. */
  axis(): number;
  line(line: SpokenLine): void;
  /** A következő feliratra lép. */
  skip(): void;
}

const { tape: T, recorder: R } = C, AT = M.recorder;
interface Playing { part: TapePartId | undefined; /** Beszédfoszlány is hallatszik. */ near: boolean; /** Az első mondat már kint van. */ begun: boolean; time: number }

/** SPEC-4 6.5: a magnó közelről. Tekerés, lejátszás, és a végén a felvétel a telefonra. */
export class Recorder {
  readonly camera = new Vector3(AT.x - R.view.back, AT.y + R.view.up, AT.z);
  readonly pose = { yaw: -Math.PI / 2, pitch: MathUtils.degToRad(R.view.pitchDeg) };
  blend = 0;
  counter: number = T.start;
  private on = false;
  private near = 0;
  /** Mióta tekeri egyfolytában, és hány fordulatnál járnak a tekercsek. */
  private held = 0;
  private turned = 0;
  private playing: Playing | undefined;
  private time = 0;
  private wound = false;
  private hissing = false;

  constructor(private readonly host: RecorderHost) {}

  /** A magnónál áll: nem járhat. */
  get active(): boolean { return this.on || this.near > 0; }
  /** Épp szól a szalag. */
  get running(): boolean { return this.playing !== undefined; }
  private done(s: Story4State): boolean { return REQUIRED_PARTS.every((id) => s.heard.includes(id)); }

  keys(s: Story4State): KeyMode {
    if (!this.on) return 'wait';
    if (this.playing) return this.playing.part && s.heard.includes(this.playing.part) ? 'speech' : 'wait';
    return this.host.talking() ? 'speech' : this.done(s) ? 'recording' : 'recorder';
  }

  begin(s: Story4State): void {
    this.counter = s.counter;
    this.on = false;
    this.playing = undefined;
    this.near = this.blend = this.held = 0;
    this.quiet();
  }

  open(): void {
    this.on = true;
    this.host.busy(true);
    this.host.audio.play('tape_click', { at: AT, volume: 0.6 });
  }

  private put(): void {
    this.on = false;
    this.quiet();
    this.host.send({ type: 'recorder:left', at: Math.round(this.counter) });
  }

  press(code: string, s: Story4State): void {
    const { host, playing } = this, act = code === 'KeyE' || code === 'Mouse0';
    if (!this.on || (!act && code !== 'Tab')) return;
    // Amit még nem hallott végig, azt nem ugorja át.
    if (playing?.part && !s.heard.includes(playing.part)) return;
    if (host.talking()) { if (act) host.skip(); return; }
    if (playing) return;
    if (code === 'Tab') this.put();
    else if (this.done(s)) { host.audio.play('light_switch', { at: AT, volume: 0.5 }); this.put(); host.send({ type: 'tape:recorded' }); }
    else this.play();
  }

  private play(): void {
    const { host } = this, { part, near } = listen(Math.round(this.counter));
    host.audio.play('tape_click', { at: AT });
    this.playing = { part, near, begun: false, time: 0 };
    if (part) {
      const { at, lines } = partOf(part);
      this.counter = at;
      for (const { who, textId } of lines) host.line({ who, name: TEXTS4[`speaker.${who}`]!, text: TEXTS4[textId]! });
    } else if (near) {
      const { lines: [first] } = TAPE_PARTS.reduce((a, b) => (Math.abs(b.at - this.counter) < Math.abs(a.at - this.counter) ? b : a));
      host.audio.speak(TEXTS4[first!.textId]!, SPEAKERS[first!.who]);
    }
  }

  private stop(s: Story4State): void {
    const { host, playing } = this;
    this.playing = undefined;
    host.audio.play('tape_click', { at: AT, volume: 0.7 });
    if (playing!.part) { if (!s.heard.includes(playing!.part)) host.send({ type: 'tape:heard', id: playing!.part }); }
    else if (playing!.near) host.audio.speak('');
    else host.send({ type: 'tape:noise' });
  }

  update(dt: number, s: Story4State): void {
    const { host, playing } = this, was = this.near;
    this.near = MathUtils.clamp(was + (this.on ? dt : -dt) / R.blendTime, 0, 1);
    this.blend = MathUtils.smoothstep(this.near, 0, 1);
    if (was > 0 || this.on) host.phone.close = host.phone.soft = this.blend;
    if (was > 0 && this.near === 0) host.busy(false);
    this.time += dt;

    const dir = this.on && !playing ? host.axis() : 0;
    this.held = dir ? this.held + dt : 0;
    let speed = 0;
    if (dir) {
      speed = MathUtils.lerp(T.wind.slow, T.wind.fast, Math.min(1, this.held / T.wind.gather) ** 2);
      const from = this.counter;
      this.counter = MathUtils.clamp(from + dir * speed * dt, T.from, T.to);
      if (this.counter === from) speed = 0;
      this.turned += (this.counter - from) * AT.wind;
    }
    if (speed > 0 || this.wound) host.audio.setLoop('tape_wind', speed > 0 ? 1 : 0, 0.08, MathUtils.lerp(0.6, 1.7, speed / T.wind.fast));
    this.wound = speed > 0;

    let voice = 0;
    if (playing) {
      playing.time += dt;
      this.turned += AT.play * dt;
      const talking = host.talking();
      if (playing.part ? talking : playing.near) voice = 0.25 + 0.75 * Math.abs(Math.sin(this.time * 9.1) * Math.sin(this.time * 5.3 + 1));
      if (talking) playing.begun = true;
      if (playing.part ? playing.begun && !talking : playing.time >= R.noise) this.stop(s);
    }
    if ((this.playing !== undefined) !== this.hissing) host.audio.setLoop('tape_noise', (this.hissing = this.playing !== undefined) ? 1 : 0, 0.15);
    host.machines.tape(this.counter, this.turned, voice);
  }

  private quiet(): void {
    const { audio } = this.host;
    if (this.wound) audio.setLoop('tape_wind', 0, 0.08);
    if (this.hissing) audio.setLoop('tape_noise', 0, 0.1);
    this.wound = this.hissing = false;
  }
}

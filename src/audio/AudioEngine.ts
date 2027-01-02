import { Audio, AudioListener, type Camera, Group, PositionalAudio, type Vector3Like } from 'three';
import { AUDIO, MINE, MUMBLE, PLACEMENTS, SPEAKERS } from '../config';
import type { World } from '../world/World';
import { tunnelAt, tunnelFloor } from '../world/cellarPlan';
import { CELLAR_ROOM, roomAt, TUNNEL_ROOM } from '../world/rooms';
import { cutoffBetween, fromBelow, hearing } from './Occlusion';
import { isSpoken, mumble, type Speaker } from './mumble';
import type { PlayOptions, SoundOutput } from './SoundDirector';
import { SOUNDS, type SoundDef, type SoundGroup, type SoundId } from './soundbank';

type Node = Audio<AudioNode>;
interface Voice { node: Node; spatial: PositionalAudio | undefined; filter: BiquadFilterNode | undefined; /** A ház fala: kintről elnémítja a benti hangot. */ wall: GainNode | undefined }
/** A beállítások három hangereje. */
export type VolumeId = 'ambient' | 'voice' | 'sfx';
const VOLUME_OF: Readonly<Record<SoundGroup, VolumeId>> = { ambient: 'ambient', radio: 'ambient', voice: 'voice', sfx: 'sfx', dry: 'sfx', pipe: 'ambient' };
interface Bank { voices: Voice[]; next: number }

const IDS = Object.keys(SOUNDS) as SoundId[];
const LOOP_PLACES: Readonly<Partial<Record<SoundId, Vector3Like>>> = {
  fire_loop: { ...PLACEMENTS.fireplace, y: 0.5 }, clock_loop: PLACEMENTS.wallClock, radio_loop: PLACEMENTS.radio,
  blaze_near: { ...PLACEMENTS.table, y: 1 }, tunnel_air: { ...tunnelAt(2), y: tunnelFloor(2) + 1 },
  mercury_hum: MINE.hum, stove_iron: MINE.stove, pumps_near: { x: MINE.pumps.x0, y: 1.2, z: MINE.pumps.door },
};
/** Játék közben folyamatosan futó hangok. */
const RUNNING_LOOPS: readonly SoundId[] = ['wind_out', 'wind_in', 'fire_loop', 'clock_loop', 'radio_loop', 'align_hum', 'blaze_far', 'blaze_near', 'breath_smoke', 'engine_loop', 'wheel_spin', 'carbide_hiss', 'plow_loop', 'attic_wind', 'tunnel_air', 'pipe_hum', 'forest_wind', 'mercury_hum', 'stove_iron', 'pumps_near', 'pumps_far', 'tape_noise', 'tape_wind'];
/** A setTargetAtTime ennyi időállandó alatt éri el a célérték 95%-át. */
const SETTLE = 3;

/** Egy lentről hallott hang helye a padlás alatt. */
const level = (id: SoundId): { volume: number; refDistance?: number } => AUDIO.levels[id];

/**
 * Hangmotor. A `start` csak kattintásból hívható, mert a böngésző addig nem enged hangot.
 * Amíg a hangok töltődnek, a kért hangerők megjegyződnek, az egyszeri hangok kimaradnak.
 */
export class AudioEngine implements SoundOutput {
  readonly object = new Group();
  ready = false;
  listener: AudioListener | undefined;
  private readonly files = new Map<string, Promise<ArrayBuffer | undefined>>();
  private readonly banks = new Map<SoundId, Bank>();
  private readonly groups = new Map<SoundGroup, GainNode>();
  /** A folyamatos hangok csoportonként ezen át szólnak: beszéd alatt ez halkul el. */
  private readonly beds = new Map<SoundGroup, GainNode>();
  /** Mennyire szólnak most a folyamatos hangok; méréshez is. */
  bedLevel = 1;
  private readonly groupLevels: Record<SoundGroup, number> = { ambient: 1, radio: 1, voice: 1, sfx: 1, dry: 1, pipe: 1 };
  private readonly volumes = new Map<VolumeId, GainNode>();
  private readonly volumeLevels: Record<VolumeId, number> = { ambient: 1, voice: 1, sfx: 1 };
  private readonly loopLevels = new Map<SoundId, number>([['align_hum', 0], ['blaze_far', 0], ['blaze_near', 0], ['breath_smoke', 0], ['engine_loop', 0], ['wheel_spin', 0], ['carbide_hiss', 0], ['plow_loop', 0], ['attic_wind', 0], ['tunnel_air', 0], ['pipe_hum', 0], ['forest_wind', 0], ['mercury_hum', 0], ['stove_iron', 0], ['pumps_near', 0], ['pumps_far', 0], ['tape_noise', 0], ['tape_wind', 0]]);
  /** A föld alatti visszhang: mennyi hallatszik belőle. */
  private echo: GainNode | undefined;
  private echoInput: AudioNode | undefined;
  private echoLevel = 0;
  private wait = 0;
  private muffle: number = AUDIO.clearCutoff;
  private readonly muffles: BiquadFilterNode[] = [];
  private speech: { source: AudioBufferSourceNode; gain: GainNode; place?: { at: Vector3Like; panner: PannerNode; filter: BiquadFilterNode } } | undefined;

  constructor(private readonly camera: Camera, private readonly world: World) {
    this.object.name = 'audio';
    for (const id of IDS) for (const file of SOUNDS[id].files) this.files.set(file, this.fetchFile(file));
  }

  get context(): AudioContext | undefined { return this.listener?.context; }

  /** Kattintásból hívd. Ismételt hívása ártalmatlan. */
  async start(): Promise<void> {
    if (this.listener) return;
    const listener = this.listener = new AudioListener();
    this.camera.add(listener);
    void listener.context.resume();
    for (const [id, value] of Object.entries(this.volumeLevels) as [VolumeId, number][]) {
      const gain = listener.context.createGain();
      gain.gain.value = value;
      // A hangokat, Dani sajátjai kivételével, a füst letompíthatja.
      if (id === 'voice') gain.connect(listener.getInput());
      else {
        const filter = listener.context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = this.muffle;
        gain.connect(filter).connect(listener.getInput());
        this.muffles.push(filter);
      }
      this.volumes.set(id, gain);
    }
    for (const [group, value] of Object.entries(this.groupLevels) as [SoundGroup, number][]) {
      const gain = listener.context.createGain();
      gain.gain.value = value;
      gain.connect(this.volumes.get(VOLUME_OF[group])!);
      this.groups.set(group, gain);
      const bed = listener.context.createGain();
      bed.connect(gain);
      this.beds.set(group, bed);
    }
    this.createEcho(listener.context);
    await Promise.all(IDS.map((id) => this.createBank(id, listener)));
    for (const id of RUNNING_LOOPS) for (const v of this.banks.get(id)?.voices ?? []) this.launch(v, LOOP_PLACES[id], 0);
    this.ready = true;
  }

  /** A lépések és a hangosan kimondott szó visszhangja (a gondolaté és a csepegésé nem): késleltetés, amely tompulva ismétli önmagát. A ház szintjén néma. */
  private createEcho(context: AudioContext): void {
    const { delay, repeat, cutoff } = AUDIO.echo, line = context.createDelay(1), low = context.createBiquadFilter(), again = context.createGain(), out = this.echo = context.createGain();
    line.delayTime.value = delay;
    low.type = 'lowpass';
    low.frequency.value = cutoff;
    again.gain.value = repeat;
    out.gain.value = 0;
    line.connect(low).connect(again).connect(line);
    low.connect(out).connect(this.volumes.get('sfx')!);
    this.groups.get('sfx')!.connect(line);
    this.echoInput = line;
  }

  private updateEcho({ x, y, z }: Vector3Like): void {
    const room = roomAt(x, z, y), value = room === TUNNEL_ROOM ? AUDIO.echo.tunnel : room === CELLAR_ROOM ? AUDIO.echo.cellar : 0;
    if (value === this.echoLevel) return;
    this.echoLevel = value;
    this.fade(this.echo?.gain, value, AUDIO.echo.fade);
  }

  /** Szünetben és nyitott napló mellett áll a hang is, így a jelenetek ütemezése nem csúszik el. */
  setRunning(on: boolean): void {
    void (on ? this.context?.resume() : this.context?.suspend());
  }

  play(id: SoundId, { at, volume = 1, rate = 1, delay = 0 }: PlayOptions = {}): void {
    const bank = this.banks.get(id);
    const voice = bank?.voices[bank.next];
    if (!bank || !voice) return;
    bank.next = (bank.next + 1) % bank.voices.length;
    if (voice.node.isPlaying) voice.node.stop();
    voice.node.gain.gain.cancelScheduledValues(0);
    const below = at !== undefined && fromBelow(this.camera.position, at);
    voice.node.gain.gain.value = level(id).volume * volume * (below ? AUDIO.loftGain : 1);
    voice.node.setPlaybackRate(rate);
    this.launch(voice, at, delay);
  }

  /** Aki fuldoklik, tompán hall. `undefined`: tisztán. */
  setMuffle(cutoff: number | undefined): void {
    this.muffle = cutoff ?? AUDIO.clearCutoff;
    for (const { frequency } of this.muffles) this.fade(frequency, this.muffle, AUDIO.cutoffFade * 4);
  }

  /** Hirtelen elhallgat, ami épp szól belőle. */
  hush(id: SoundId): void {
    for (const { node } of this.banks.get(id)?.voices ?? []) if (node.isPlaying) this.fade(node.gain.gain, 0, AUDIO.hush);
  }

  /** Tompa mormogás a felirathoz. Az előző mondat elhallgat; üres szövegre csak elhallgat. `at`: a szereplő szája, a hang követi. `aloud`: kimondott szó, a föld alatt visszhangzik. */
  speak(text: string, speaker: Speaker = SPEAKERS.dani, at?: Vector3Like, aloud = false): void {
    const { context } = this, group = this.groups.get('voice');
    if (!context || !group) return;
    if (this.speech) {
      this.fade(this.speech.gain.gain, 0, MUMBLE.release);
      this.speech.source.stop(context.currentTime + MUMBLE.release * 2);
      this.speech = undefined;
    }
    const samples = isSpoken(text) ? mumble(text, speaker) : undefined;
    if (!samples?.length) { this.duck(false); return; }
    this.duck(true);
    const buffer = context.createBuffer(1, samples.length, MUMBLE.rate), source = context.createBufferSource(), gain = context.createGain();
    buffer.copyToChannel(samples, 0);
    source.buffer = buffer;
    gain.gain.value = MUMBLE.volume;
    source.connect(gain);
    const speech: NonNullable<AudioEngine['speech']> = this.speech = { source, gain };
    const { threshold, knee, ratio, attack, release } = MUMBLE.limit, limit = new DynamicsCompressorNode(context, { threshold, knee, ratio, attack, release }), boost = context.createGain();
    boost.gain.value = MUMBLE.boost * (speaker.volume ?? 1);
    // A lánc végén áll: a térhatás is erősíthet.
    limit.connect(boost).connect(group);
    if (aloud && this.echoInput) boost.connect(this.echoInput);
    if (at) {
      const panner = context.createPanner(), filter = context.createBiquadFilter();
      panner.panningModel = 'HRTF';
      panner.refDistance = MUMBLE.refDistance;
      filter.type = 'lowpass';
      gain.connect(filter).connect(panner).connect(limit);
      speech.place = { at, panner, filter };
      this.placeSpeech();
    } else if (speaker.band) {
      const low = context.createBiquadFilter(), high = context.createBiquadFilter();
      low.type = 'highpass'; low.frequency.value = speaker.band[0];
      high.type = 'lowpass'; high.frequency.value = speaker.band[1];
      gain.gain.value = MUMBLE.volume * MUMBLE.bandGain;
      gain.connect(low).connect(high).connect(limit);
    } else gain.connect(limit);
    source.onended = () => {
      gain.disconnect();
      boost.disconnect();
      if (this.speech === speech) { this.speech = undefined; this.duck(false); }
    };
    source.start();
  }

  /** A folyamatos hangok beszéd alatt visszahúzódnak, utána lassan visszatérnek. */
  private duck(on: boolean): void {
    const { context } = this, { level: low, down, hold, up } = MUMBLE.duck, value = on ? low : 1;
    if (!context || this.bedLevel === value) return;
    this.bedLevel = value;
    for (const { gain } of this.beds.values()) {
      gain.cancelScheduledValues(context.currentTime);
      gain.setTargetAtTime(value, context.currentTime + (on ? 0 : hold), (on ? down : up) / SETTLE);
    }
  }

  private placeSpeech(): void {
    const place = this.speech?.place;
    if (!place) return;
    const { at, panner, filter } = place, { x, z } = this.camera.position;
    panner.positionX.value = at.x; panner.positionY.value = at.y; panner.positionZ.value = at.z;
    filter.frequency.value = cutoffBetween(this.world, x, z, at.x, at.z);
  }

  /** A játékos beállítása; a jelenetek hangerejétől független. */
  setVolume(id: VolumeId, value: number): void {
    this.volumeLevels[id] = value;
    const gain = this.volumes.get(id);
    if (gain) gain.gain.value = value;
  }

  setGroup(group: SoundGroup, value: number, seconds: number = AUDIO.groupFade): void {
    this.groupLevels[group] = value;
    this.fade(this.groups.get(group)?.gain, value, seconds);
  }

  setLoop(id: SoundId, value: number, seconds = 0, rate?: number): void {
    this.loopLevels.set(id, value);
    for (const v of this.banks.get(id)?.voices ?? []) {
      this.fade(v.node.gain.gain, value * level(id).volume, seconds);
      if (rate !== undefined) v.node.setPlaybackRate(rate);
    }
  }

  /** Mozgó, folyamatosan szóló hang helye. */
  moveLoop(id: SoundId, at: Vector3Like): void {
    for (const { spatial } of this.banks.get(id)?.voices ?? []) spatial?.position.copy(at);
  }

  flutterRadio(seconds: number): void {
    const gain = this.groups.get('radio')?.gain;
    if (!gain || !this.context) return;
    const { steps, min, max } = AUDIO.crackle;
    const now = this.context.currentTime;
    gain.cancelScheduledValues(now);
    for (let i = 0; i < steps; i++) gain.setValueAtTime(min + Math.random() * (max - min), now + (i * seconds) / steps);
  }

  /** Jelenet megszakításakor: elhallgatnak az egyszeri hangok, visszaáll a hangerő. */
  reset(): void {
    for (const [id, bank] of this.banks) {
      if (SOUNDS[id].loop) continue;
      for (const { node } of bank.voices) if (node.isPlaying) node.stop();
    }
    this.setGroup('ambient', 1);
    this.setGroup('radio', 1);
  }

  /** Újraszámolja a szóló térbeli hangok tompítását. */
  update(dt: number, from: Vector3Like): void {
    this.placeSpeech();
    if ((this.wait -= dt) > 0) return;
    this.wait = AUDIO.occlusionInterval;
    const now = this.context?.currentTime ?? 0;
    this.updateEcho(from);
    for (const bank of this.banks.values()) for (const { spatial, filter, wall } of bank.voices) {
      if (!spatial?.isPlaying || !filter || !wall) continue;
      const { cutoff, gain } = hearing(this.world, from, spatial.position);
      filter.frequency.setTargetAtTime(cutoff, now, AUDIO.cutoffFade / SETTLE);
      wall.gain.setTargetAtTime(gain, now, AUDIO.wallFade / SETTLE);
    }
  }

  private launch(voice: Voice, at: Vector3Like | undefined, delay: number): void {
    const { node, spatial, filter, wall } = voice;
    if (spatial && filter && wall && at) {
      spatial.position.copy(at);
      spatial.updateMatrixWorld(true);
      // Azonnal a helyén szóljon, ne az előző helyéről csússzon át.
      const p = spatial.panner;
      for (const [param, value] of [[p.positionX, at.x], [p.positionY, at.y], [p.positionZ, at.z]] as const) {
        param.cancelScheduledValues(0);
        param.value = value;
      }
      const { cutoff, gain } = hearing(this.world, this.camera.position, at);
      filter.frequency.cancelScheduledValues(0);
      filter.frequency.value = cutoff;
      wall.gain.cancelScheduledValues(0);
      wall.gain.value = gain;
    }
    node.play(delay);
  }

  private fade(param: AudioParam | undefined, value: number, seconds: number): void {
    if (!param || !this.context) return;
    const now = this.context.currentTime;
    param.cancelScheduledValues(now);
    if (seconds === 0) param.setValueAtTime(value, now);
    else param.setTargetAtTime(value, now, seconds / SETTLE);
  }

  private async fetchFile(file: string): Promise<ArrayBuffer | undefined> {
    try {
      const response = await fetch(import.meta.env.BASE_URL + file);
      return response.ok ? await response.arrayBuffer() : undefined;
    } catch { return undefined; }
  }

  private async createBank(id: SoundId, listener: AudioListener): Promise<void> {
    const def: SoundDef = SOUNDS[id];
    const group = (def.loop ? this.beds : this.groups).get(def.group);
    const voices = await Promise.all(def.files.map(async (file): Promise<Voice | undefined> => {
      try {
        const data = await this.files.get(file);
        if (!data) throw new Error('nem tölthető le');
        return this.createVoice(id, def, await listener.context.decodeAudioData(data.slice(0)), listener, group);
      } catch (e) {
        console.warn(`Hiányzó vagy hibás hang: ${file}`, e);
        return undefined;
      }
    }));
    this.banks.set(id, { voices: voices.filter((v) => v !== undefined), next: 0 });
  }

  private createVoice(id: SoundId, def: SoundDef, buffer: AudioBuffer, listener: AudioListener, group: GainNode | undefined): Voice {
    const spatial = def.spatial ? new PositionalAudio(listener) : undefined;
    const node: Node = spatial ?? new Audio(listener);
    node.setBuffer(buffer).setLoop(def.loop);
    // A Three.js közvetlenül a hallgatóra köt; mi a csoport hangerején vezetjük át.
    node.gain.disconnect();
    if (group) node.gain.connect(group);
    node.gain.gain.value = level(id).volume * (this.loopLevels.get(id) ?? 1);
    let filter: BiquadFilterNode | undefined, wall: GainNode | undefined;
    if (spatial) {
      spatial.setRefDistance(level(id).refDistance ?? 1);
      filter = listener.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = AUDIO.clearCutoff;
      wall = listener.context.createGain();
      spatial.setFilters([filter, wall]);
    }
    this.object.add(node);
    return { node, spatial, filter, wall };
  }
}

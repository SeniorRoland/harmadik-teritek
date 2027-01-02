import { ATTIC } from '../config';
import type { Game } from '../core/Game';
import type { CharacterTrial } from './CharacterTrial';
import type { MeasurePhase } from '../interact/PrintMeasure';
import type { AlignPhase } from '../interact/PhotoAlign';
import { QUALITY, type QualityLevel } from '../render/quality';
import type { Beat2Id } from '../story/chapter2/types';
import { type Beat3Id, isChapter3 } from '../story/chapter3/types';
import { type Beat4Id, isChapter4 } from '../story/chapter4/types';
import { type AnyKnownClueId, type Beat5Id, isChapter5 } from '../story/chapter5/types';
import { isChapter2 } from '../story/chapter2/types';
import type { BeatId } from '../story/types';
import { alongTunnel } from '../world/cellarPlan';
import { roomAt } from '../world/rooms';

export interface DebugApi {
  state(): {
    frames: number; loaded: boolean; paused: boolean; yaw: number; pitch: number; calls: number; triangles: number;
    x: number; z: number; eyeY: number;
    /** Ajtónként a nyitottság radiánban. */
    doors: Record<string, number>;
    /** Az égő lámpák helyiségei. */
    lamps: string[];
    beat: BeatId | Beat2Id | Beat3Id | Beat4Id | Beat5Id; clues: AnyKnownClueId[]; chapter: 1 | 2 | 3 | 4 | 5; asked: string[]; /** A 2. fejezet eleje: feketéből nyílik a kép. */ opening: boolean; /** Telefonál vagy beszélget. */ frozen: boolean; tea: boolean; /** Danin van-e kabát. */ coat: boolean; /** Marci bácsi lábnyomainak száma. */ bootPrints: number; sequence: string | undefined; /** A prológus szakasza. */ prologue: string; /** Másodperc a jelenet kezdetétől. */ sequenceTime: number; inspecting: string | undefined;
    /** A fotóillesztés szakasza és közelsége. */
    aligning: AlignPhase; score: number;
    /** A nyommérés szakasza, és a léc távolsága a saroktól, méterben. */
    measuring: MeasurePhase; ruler: number;
    /** A fejezetekben eltöltött játékidő, másodperc. */
    playSeconds: number;
  };
  /** A hangmotor állapota, és a két fülhöz érkező jel erőssége (RMS) az elmúlt pillanatban. */
  /** A szereplő legnagyobb rándulása ennyi idő alatt, mm. */
  shake(seconds: number): number;
  /** Marci bácsi, ha jelen van. */
  figure(): { x: number; y: number; z: number; yaw: number; speed: number; eyeY: number; phase: string; speaking: boolean } | undefined;
  /** Az álarcos alak (3. fejezet). */
  hunt(): { state: string; present: boolean; x: number; z: number; yaw: number; time: number; path: number; breathing: boolean; raise: boolean; hiding: boolean; phone: boolean; evicting: boolean; busy: boolean; /** Mennyire van fent a létrán; meglátta-e fent Danit. */ climb: number; alarmed: boolean; /** Áll-e már a feldőlt szék. */ chair: boolean };
  /** Az alak azonnal a megadott helyen áll. */
  putIntruder(x: number, z: number, yaw: number): void;
  /** Gábor és a hókotró. */
  gabor(): { phase: string; x: number; z: number; yaw: number; y: number; speaking: boolean; plow: string; plowX: number; plowZ: number; /** Mennyire áll ki oldalra a sofőr ajtaja; negatív: befelé. */ door: number };
  /** Ég-e a láng a kert végében. */
  flame(): boolean;
  audio(): { running: boolean; ready: boolean; /** A folyamatos hangok ereje: beszéd alatt halkabb. */ beds: number; left: number; right: number };
  look(yaw: number, pitch: number): void;
  /** `up`: a padlásra; számként a talp magassága, a pincéhez. */
  teleport(x: number, z: number, yaw: number, up?: boolean | number): void;
  /** A pince és a táró: melyikben van a játékos, a talpa magassága, a táróban megtett út, és ég-e a telefon lámpája. */
  below(): { room: string; y: number; s: number; phone: boolean; glint: number; /** A csőhöz hajol. */ listening: boolean };
  /** Átkapcsolja a helyiség lámpáját. */
  lamp(room: string): void;
  findClue(id: AnyKnownClueId): void;
  /** A kamera függőleges látószöge most, nagyítással együtt. */
  fov(): number;
  skipTo(beat: BeatId | Beat2Id | Beat3Id | Beat4Id | Beat5Id): void;
  /** A bányaüzem: hol jár a játékos, mi látszik, ég-e a fák közt a fény, és mire néz. */
  mine(): { away: boolean; room: string; wanderer: boolean; flags: string[]; target: string; phone: boolean; phoneDue: boolean; /** A nyitott könyv. */ ledger: string | undefined; past: boolean; /** A magnó: nála áll-e, mit mutat a számláló, szól-e. */ recorder: { at: boolean; counter: number; running: boolean }; switches: Record<string, boolean>; heard: string[]; /** Gábor, ha látszik. */ gabor: { x: number; z: number; yaw: number } | undefined; /** A kazetta számai. */ cassette: { at: boolean; digits: number[] }; /** Hány kérdés közül választhat. */ options: number; /** A keresés: hol tart, hányszor kapta el, mennyire sötét a kép. */ chase: { state: string; caught: number; dark: number; lamp: boolean }; cart: number; /** A hókotró az udvaron. */ plow: { phase: string; x: number; z: number }; /** A kompresszorházban: a jelenet órája, hány koppanás szólt, hány pötty látszik. */ signal: { clock: number; taps: number; dots: number; /** Gábor lámpája az ajtó előtt. */ torch: number; /** Be van-e reteszelve az ajtó. */ bolted: boolean; /** Hány ütés érte az ajtót, és mennyire rándul meg. */ blows: number; shake: number }; beatSeconds: number };
  /** Az égő ház: mennyire fogyott el a levegő, állva van-e a füstben, elájult-e, és ég-e a ház. */
  fire(): { held: number; choking: boolean; fainted: boolean; dark: number; burning: boolean; street: string; /** Mennyi ideje vette fel a padláson a tárgyat (negatív: még nem), és mi alatt szakadt be a födém. */ collapse: number; fallen: readonly string[] };
  /** Méréshez: a füst ki- és bekapcsolása. */
  smoke(on: boolean): void;
  /** Az 1986-os folyosó képe, illesztés nélkül. */
  past(on: boolean): void;
  /** Az udvari lámpa kapcsolása. */
  yardLamp(on: boolean): void;
  /** A padlás (3. fejezet): fent van-e a játékos, a zár számjegyei, a napló oldala. */
  loft(): { up: boolean; frozen: boolean; digits: number[]; /** A kézben tartott tárgy. */ holding: string | undefined; page: number; ladder: boolean };
  /** Ennyi játékidőt játszik le azonnal, kirajzolás nélkül. */
  advance(seconds: number): void;
  /** PNG-be menti az 1994-es jelenetről készült családi képet. */
  renderFamilyPhoto(): Promise<void>;
}
declare global { interface Window { __game?: DebugApi } }

const STEP = 0.05;

let analysers: [AnalyserNode, AnalyserNode] | undefined;
const samples = new Float32Array(8192);

function meter(game: Game): { left: number; right: number } {
  const listener = game.audio.listener;
  if (!listener) return { left: 0, right: 0 };
  if (!analysers) {
    const split = listener.context.createChannelSplitter(2);
    // Az egycsatornás hangok is mindkét fülre jussanak a mérőben.
    split.channelCount = 2;
    listener.getInput().connect(split);
    const tap = (channel: number) => {
      const a = listener.context.createAnalyser();
      a.fftSize = samples.length;
      split.connect(a, channel);
      return a;
    };
    analysers = [tap(0), tap(1)];
  }
  const rms = (a: AnalyserNode) => {
    a.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const v of samples) sum += v * v;
    return Math.sqrt(sum / samples.length);
  };
  return { left: rms(analysers[0]), right: rms(analysers[1]) };
}

/** Csak fejlesztői módban, ?debug=1 mellett. A mérföldkövekkel bővül, lásd SPEC 13. */
export function installDebug(game: Game): void {
  // A mérés ne változtassa meg a képet ellenőrzés közben; kérésre itt is kipróbálható.
  if (!new URLSearchParams(location.search).has('probe')) game.probe = undefined;
  game.plain = new URLSearchParams(location.search).has('plain');
  const wanted = new URLSearchParams(location.search).get('quality');
  if (wanted && wanted in QUALITY) game.setQuality(wanted as QualityLevel);
  const info = game.pipeline.renderer.info;
  info.autoReset = false;
  let calls = 0, triangles = 0, lastFrames = 0, loaded = false;

  const panel = document.createElement('pre');
  panel.className = 'debug';
  document.body.append(panel);

  const sample = () => {
    // A betöltés alatti előkészítő rajzolások nem tartoznak egyik képkockához sem.
    if (!loaded) { loaded = game.loaded; info.reset(); lastFrames = game.frames; return; }
    if (game.frames !== lastFrames) {
      const n = game.frames - lastFrames;
      calls = Math.round(info.render.calls / n);
      triangles = Math.round(info.render.triangles / n);
      info.reset();
      lastFrames = game.frames;
      const { beat, clues } = game.story.state;
      panel.textContent = `fps ${n * 2}\nhívás ${calls}\nháromszög ${triangles}\nszünet ${game.paused ? 'igen' : 'nem'}\nlépés ${beat}\nnyom ${clues.length}`;
    }
  };
  setInterval(sample, 500);

  window.__game = {
    state: () => ({
      frames: game.frames, loaded: game.loaded, paused: game.paused, yaw: game.yaw, pitch: game.pitch, calls, triangles,
      x: game.player.position.x, z: game.player.position.z, eyeY: game.player.eyeY,
      doors: Object.fromEntries([...game.world.doors, ...game.world.mine.doors].map((d) => [d.id, d.angle])),
      lamps: game.world.litLamps(),
      beat: game.story.state.beat, clues: [...game.story.state.clues], chapter: isChapter5(game.story.state) ? 5 : isChapter4(game.story.state) ? 4 : isChapter3(game.story.state) ? 3 : isChapter2(game.story.state) ? 2 : 1,
      asked: 'asked' in game.story.state ? [...game.story.state.asked] : [], opening: game.isOpening, frozen: game.stage.frozen, tea: game.world.props.tea.visible, coat: !game.world.props.coat.visible, bootPrints: game.world.bootPrints.count,
      sequence: game.story.sequence, prologue: game.prologue.phase, sequenceTime: game.story.sequenceTime, inspecting: game.inspector.active,
      aligning: game.align.phase, score: game.align.score, measuring: game.measure.phase, ruler: game.measure.offset, playSeconds: game.story.state.playSeconds,
    }),
    shake: (seconds) => (game.trial as CharacterTrial | undefined)?.shake(seconds) ?? 0,
    figure: () => {
      const trial = (game.trial as Partial<CharacterTrial> | undefined)?.state?.(), { who, phase } = game.stage;
      if (trial || !who || phase === 'away') return trial;
      return { x: who.walk.x, y: who.object.position.y, z: who.walk.z, yaw: who.walk.yaw, speed: who.walk.speed, eyeY: who.eye.y, phase, speaking: who.speaking, snow: who.snow };
    },
    hunt: () => {
      const { hunt } = game, i = hunt.intruder, w = i?.who.walk;
      return {
        state: i?.hunter.state ?? '', present: i?.present ?? false, x: w?.x ?? 0, z: w?.z ?? 0, yaw: w?.yaw ?? 0, time: i?.hunter.time ?? 0, path: w?.path.length ?? 0,
        breathing: i?.orders?.breathing ?? false, raise: i?.orders?.raise ?? false, hiding: hunt.hiding, phone: hunt.phone.on, evicting: hunt.eviction.active, busy: hunt.busy, climb: i?.orders?.climb ?? 0, alarmed: (i?.hunter.alarm ?? 0) > 0, chair: game.world.props.chair.up,
      };
    },
    putIntruder: (x, z, yaw) => { const i = game.hunt.intruder; i?.who.place(x, z, yaw); if (i) i.hunter.sent = false; },
    gabor: () => {
      const { phase, who, plow } = game.stage.gabor;
      return { phase, x: who?.walk.x ?? 0, z: who?.walk.z ?? 0, yaw: who?.walk.yaw ?? 0, y: who?.object.position.y ?? 0, speaking: who?.speaking ?? false, plow: plow.phase, plowX: plow.x, plowZ: plow.z, door: plow.swing };
    },
    flame: () => game.stage.garden.burning,
    audio: () => ({ running: game.audio.context?.state === 'running', ready: game.audio.ready, beds: game.audio.bedLevel, ...meter(game) }),
    look(yaw, pitch) { game.yaw = yaw; game.pitch = pitch; },
    teleport(x, z, yaw, up = false) { game.player.teleport(x, z, up === true ? ATTIC.rise : Number(up)); game.yaw = yaw; game.pitch = 0; },
    below: () => { const { x, y, z } = game.player.position; return { room: roomAt(x, z, y), y, s: alongTunnel(x, z).s, phone: game.hunt.phone.on, glint: game.world.cellar.glasses.lens.emissiveIntensity, listening: game.deep.frozen }; },
    lamp(room) { game.world.toggleLamp(room); },
    fov: () => game.camera.fov,
    findClue(id) { game.story.send({ type: 'clue:found', id } as Parameters<typeof game.story.send>[0]); },
    skipTo(beat) { game.skipTo(beat); },
    mine: () => { const { x, y, z } = game.player.position, { flags } = game.story.state, { aimed } = game; return { away: game.world.away, room: roomAt(x, z, y), wanderer: game.world.mine.wanderer?.visible ?? false, flags: Object.keys(flags).filter((f) => flags[f]), target: aimed?.site ?? aimed?.door?.id ?? '', phone: game.hunt.phone.on, phoneDue: game.mine.phoneDue, ledger: game.mine.ledger.id, past: game.world.mine.isPast, recorder: { at: game.mine.recorder.active, counter: Math.round(game.mine.recorder.counter), running: game.mine.recorder.running }, switches: isChapter4(game.story.state) ? { ...game.story.state.switches } : {}, heard: isChapter4(game.story.state) ? [...game.story.state.heard] : [], gabor: game.mine.gabor.who?.object.visible ? { x: game.mine.gabor.who.walk.x, z: game.mine.gabor.who.walk.z, yaw: game.mine.gabor.who.walk.yaw } : undefined, beatSeconds: game.story.state.beatSeconds, signal: { clock: game.story.state.armedSeconds, taps: game.mine.signal.taps, dots: game.world.mine.shownDots, torch: game.mine.signal.torch, bolted: game.mine.signal.bolted, blows: game.mine.signal.blows.count, shake: game.mine.signal.blows.shake }, cassette: { at: game.mine.cassette.active, digits: [...game.mine.cassette.digits] }, options: game.mine.options, chase: { state: game.mine.chase.seeker.state, caught: game.mine.chase.seeker.attempt - 1, dark: game.mine.chase.dark, lamp: game.world.mine.towerLight?.visible ?? false }, cart: game.world.mine.cartX, plow: { phase: game.world.mine.plow?.phase ?? '', x: game.world.mine.plow?.x ?? 0, z: game.world.mine.plow?.z ?? 0 } }; },
    fire: () => { const { held, choking, fainted, dark, blaze } = game.fire; return { held, choking, fainted, dark, burning: blaze !== undefined, street: game.fire.street.phase, collapse: game.fire.collapse?.since ?? -1, fallen: game.fire.collapse?.fallen ?? [] }; },
    smoke(on) { if (game.fire.blaze) game.fire.blaze.smoky = on; },
    past(on) { game.world.setPast(on); },
    yardLamp(on) { game.world.mine.setLamp(game.pipeline.renderer, on); },
    loft: () => ({ up: game.world.inAttic, frozen: game.loft.frozen, digits: [...game.loft.digits], holding: game.inspector.active, page: game.loft.diary.isOpen ? game.loft.diary.page : -1, ladder: game.world.ladder.ready }),
    advance(seconds) { for (let i = 0; i < Math.round(seconds / STEP); i++) game.update(STEP); },
    async renderFamilyPhoto() {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(await game.familyPhoto.toPng(game.pipeline.renderer));
      link.download = 'family_photo.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    },
  };
}

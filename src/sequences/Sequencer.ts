import { KNOCK_TIMELINE, REFLECTION_TIMELINE as R, RUMBLE } from '../config';

/** Amit egy jelenet a világtól kér. A hangokat a `SoundDirector`, a port a `Dust` hajtja végre. */
export type SequenceEffect =
  | 'rumble' | 'glassRattle'
  | 'radioCrackle' | 'radioOff' | 'ambientDuck' | 'silence' | 'firstKnocks' | 'secondKnocks' | 'dust' | 'ambientReturn'
  /** Az ablak hívása: a történet kéri, nem idővonal. */
  | 'iceCrack'
  /** 2. fejezet: csengetnek, illetve a férfi beszól az ajtón túlról. */
  | 'approach' | 'doorbell' | 'callIn'
  | 'reflectionStart' | 'fireFlare' | 'lastKnock' | 'cutToBlack';

interface Cue { at: number; textId?: string; effect?: SequenceEffect }
interface Timeline { duration: number; cues: readonly Cue[] }

const T = KNOCK_TIMELINE;

const TIMELINES: Readonly<Record<string, Timeline>> = {
  /** A `Prologue` viszi végig: addig tart, amíg a játékos elindul gyalog. */
  intro: { duration: Infinity, cues: [] },
  /** A 2. fejezet jelenetei: a `Chapter2Stage` viszi végig őket. */
  call: { duration: Infinity, cues: [] }, arrival: { duration: Infinity, cues: [] },
  visit: { duration: Infinity, cues: [] }, leave: { duration: Infinity, cues: [] }, lamp: { duration: Infinity, cues: [] },
  rumble: {
    duration: RUMBLE.duration,
    cues: [{ at: 0, effect: 'rumble' }, { at: RUMBLE.glassRattle, effect: 'glassRattle' }],
  },
  knock: {
    duration: T.end,
    cues: [
      { at: T.radioCrackle, effect: 'radioCrackle' },
      { at: T.radioOff, effect: 'radioOff' },
      { at: T.ambientDuck, effect: 'ambientDuck' },
      { at: T.silence, effect: 'silence' },
      { at: T.firstKnocks, effect: 'firstKnocks', textId: 'knock.caption' },
      { at: T.secondKnocks, effect: 'secondKnocks', textId: 'knock.caption' },
      { at: T.dust, effect: 'dust' },
      { at: T.daniLine, textId: 'knock.dani' },
      { at: T.ambientReturn, effect: 'ambientReturn' },
    ],
  },
  reflection: {
    duration: R.end,
    cues: [
      { at: 0, effect: 'reflectionStart' },
      { at: R.him, textId: 'window.him' },
      { at: R.flare, effect: 'fireFlare' },
      { at: R.line, textId: 'reflection.dani' },
      { at: R.knock, effect: 'lastKnock' },
      { at: R.black, effect: 'cutToBlack' },
    ],
  },
};

export interface SequenceOutput {
  say(textId: string): void;
  effect(id: SequenceEffect): void;
}

/** Egyszerre egy jelenetet játszik le játékidőben. */
export class Sequencer {
  active: string | undefined;
  time = 0;

  play(id: string): void {
    this.active = id in TIMELINES ? id : undefined;
    this.time = 0;
  }

  /** A most befejeződött jelenet azonosítóját adja vissza. */
  update(dt: number, out: SequenceOutput): string | undefined {
    const id = this.active;
    const timeline = id === undefined ? undefined : TIMELINES[id];
    if (!timeline) return undefined;
    const before = this.time;
    this.time += dt;
    for (const cue of timeline.cues) {
      if (before > cue.at || this.time <= cue.at) continue;
      if (cue.effect) out.effect(cue.effect);
      if (cue.textId) out.say(cue.textId);
    }
    if (this.time < timeline.duration) return undefined;
    this.active = undefined;
    return id;
  }
}

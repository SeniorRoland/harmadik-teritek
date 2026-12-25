import { INTRO, KNOCK_TIMELINE, RUMBLE } from '../config';

/** Amit egy jelenet a világtól kér. A hangokat a `SoundDirector`, a port a `Dust` hajtja végre. */
export type SequenceEffect =
  | 'introSilence' | 'introOpen' | 'rumble' | 'glassRattle'
  | 'radioCrackle' | 'radioOff' | 'ambientDuck' | 'silence' | 'firstKnocks' | 'secondKnocks' | 'dust' | 'ambientReturn';

interface Cue { at: number; textId?: string; effect?: SequenceEffect }
interface Timeline { duration: number; cues: readonly Cue[] }

const T = KNOCK_TIMELINE;

/** A `reflection` jelenet az M6-ban készül el. */
const TIMELINES: Readonly<Record<string, Timeline>> = {
  intro: {
    duration: INTRO.duration,
    cues: [
      { at: 0, effect: 'introSilence' },
      { at: INTRO.voicemailAt, textId: 'intro.voicemail' },
      { at: INTRO.fadeAt, effect: 'introOpen' },
    ],
  },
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

/** Mennyire fekete a kép: 1 = teljesen. */
export function introDarkness(sequence: string | undefined, time: number): number {
  if (sequence !== 'intro') return 0;
  return Math.min(1, Math.max(0, (INTRO.duration - time) / (INTRO.duration - INTRO.fadeAt)));
}

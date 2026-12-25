import { INTRO, KNOCK_TIMELINE, RUMBLE } from '../config';

interface Cue { at: number; textId: string }
interface Timeline { duration: number; cues: readonly Cue[] }

/** A jelenetek feliratai. A hangjuk az M3-ban, a `reflection` jelenet az M6-ban készül el. */
const TIMELINES: Readonly<Record<string, Timeline>> = {
  intro: { duration: INTRO.duration, cues: [{ at: INTRO.voicemailAt, textId: 'intro.voicemail' }] },
  rumble: { duration: RUMBLE.duration, cues: [] },
  knock: {
    duration: KNOCK_TIMELINE.end,
    cues: [
      { at: KNOCK_TIMELINE.firstKnocks, textId: 'knock.caption' },
      { at: KNOCK_TIMELINE.secondKnocks, textId: 'knock.caption' },
      { at: KNOCK_TIMELINE.daniLine, textId: 'knock.dani' },
    ],
  },
};

/** Egyszerre egy jelenetet játszik le játékidőben. */
export class Sequencer {
  active: string | undefined;
  time = 0;

  play(id: string): void {
    this.active = id in TIMELINES ? id : undefined;
    this.time = 0;
  }

  /** A most befejeződött jelenet azonosítóját adja vissza. */
  update(dt: number, say: (textId: string) => void): string | undefined {
    const id = this.active;
    const timeline = id === undefined ? undefined : TIMELINES[id];
    if (!timeline) return undefined;
    const before = this.time;
    this.time += dt;
    for (const cue of timeline.cues) if (before <= cue.at && this.time > cue.at) say(cue.textId);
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

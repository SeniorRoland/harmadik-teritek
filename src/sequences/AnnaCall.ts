import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER5, PLACEMENTS, SPEAKERS } from '../config';
import { Conversation } from '../interact/Conversation';
import { ANNA_COUGH, ANNA_HELLO, ANNA_TALK, annaCut, annaKnown, ANSWER_OF } from '../story/chapter5/dialogue';
import type { AnnaAnswer, Story5Event, Story5State } from '../story/chapter5/types';
import type { Choice } from '../ui/Choices';
import type { Speech } from './Speech';

export interface CallHost {
  readonly audio: AudioEngine;
  story(): Story5State | undefined;
  send(event: Story5Event): void;
  talking(): boolean;
  busy(on: boolean): void;
  show(list: readonly Choice[], selected: number): void;
}
type Phase = 'none' | 'hello' | 'cough' | 'talk' | 'cut';

const C = CHAPTER5.call, PHONE = PLACEMENTS.telephone;

/** SPEC-5 8.2: a telefon addig csörög, amíg Dani fel nem veszi; Anna három kérdése, a döntés, és a megszakadó vonal. */
export class AnnaCall {
  readonly conversation: Conversation;
  private phase: Phase = 'none';
  private time = 0;
  private rings = 0;
  private answer: AnnaAnswer | undefined;

  constructor(private readonly host: CallHost, private readonly speech: Speech) {
    this.conversation = new Conversation(speech, {
      known: () => { const s = host.story(); return s ? annaKnown(s) : { clues: [], asked: [] }; },
      answered: (id) => { this.answer = ANSWER_OF[id]; if (this.answer) host.send({ type: 'anna:answered', answer: this.answer }); else host.send({ type: 'question:answered', id }); },
      show: (list, selected) => host.show(list, selected),
      closed: () => this.cut(),
    }, true);
  }

  /** Dani a telefonnál guggol: nézelődhet, de nem mehet el. */
  get active(): boolean { return this.phase !== 'none'; }
  /** Mióta beszélnek: közben a tűz hangosodik. */
  get seconds(): number { return this.active ? this.time : 0; }
  /** Csörög, fel lehet venni. */
  ringing(s: Story5State): boolean { return s.beat === 'hall' && !s.anna && !this.active && this.rings > 0; }

  begin(): void {
    this.phase = 'none';
    this.time = this.rings = 0;
    this.answer = undefined;
    this.conversation.close();
    this.phase = 'none';
    this.speech.clear();
  }

  pickUp(): void {
    this.host.busy(true);
    this.time = 0;
    this.phase = 'hello';
    this.speech.play(ANNA_HELLO);
  }

  press(code: string): void { if (this.conversation.active) this.conversation.press(code); else if (code === 'KeyE' || code === 'Mouse0') this.speech.skip(); }

  spoke(text: string): void { this.host.audio.speak(text, SPEAKERS.anna); }

  update(dt: number, s: Story5State): void {
    this.conversation.update();
    if (!this.active) {
      if (s.beat !== 'hall' || s.anna || s.beatSeconds < C.after + this.rings * C.every) return;
      this.rings = Math.floor((s.beatSeconds - C.after) / C.every) + 1;
      this.host.audio.play('phone_ring', { at: PHONE });
      if (this.rings > 1 && !this.host.talking()) this.host.send({ type: 'phone:rang' });
      return;
    }
    this.time += dt;
    if (this.speech.busy) return;
    if (this.phase === 'hello') {
      // Anna is hallja, hogy köhög.
      this.host.audio.play('cough', { delay: C.cough });
      this.speech.play(ANNA_COUGH);
      this.phase = 'cough';
    } else if (this.phase === 'cough') {
      this.phase = 'talk';
      this.conversation.open(ANNA_TALK);
    } else if (this.phase === 'cut') {
      this.phase = 'none';
      this.host.busy(false);
      this.host.send({ type: 'call:ended' });
    }
  }

  private cut(): void {
    if (this.phase !== 'talk' || !this.answer) return;
    this.phase = 'cut';
    this.host.audio.play('line_break');
    this.speech.play(annaCut(this.answer));
  }
}

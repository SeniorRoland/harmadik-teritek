import { type SequenceEffect, Sequencer } from '../sequences/Sequencer';
import { reduceChapter2, resumeChapter2 } from '../story/chapter2/machine';
import { isChapter2, type Story2Command, type Story2Event, type Story2State } from '../story/chapter2/types';
import { initialStory, reduceStory, resumeStory } from '../story/StoryMachine';
import type { ClueId, StoryCommand, StoryEvent, StoryState } from '../story/types';

/** Bármelyik fejezet állása. */
export type AnyStory = StoryState | Story2State;
export type AnyEvent = StoryEvent | Story2Event;

export interface StoryOutput {
  say(textId: string): void;
  save(state: AnyStory): void;
  effect(id: SequenceEffect): void;
  setRadio(on: boolean): void;
  hintSound(clue: ClueId): void;
}

/** Összeköti a tiszta történeti logikát a világgal: eseményt fogad, parancsot hajt végre. */
export class StoryRunner {
  state: AnyStory = initialStory();
  private readonly sequencer = new Sequencer();

  constructor(private readonly out: StoryOutput) {}

  get sequence(): string | undefined { return this.sequencer.active; }
  get sequenceTime(): number { return this.sequencer.time; }

  /** Új játéknál és betöltés után egyszer hívd. */
  start(from: AnyStory): void {
    this.sequencer.active = undefined;
    this.apply(isChapter2(from) ? resumeChapter2(from) : resumeStory(from));
  }

  send(event: AnyEvent): void {
    this.apply(isChapter2(this.state) ? reduceChapter2(this.state, event) : reduceStory(this.state, event as StoryEvent));
  }

  /** A prológus végén: a játékos megérkezett a falu utcájára. */
  finishIntro(): void { this.finish('intro'); }

  /** Egy idővonal nélküli jelenet végén: aki lejátszotta, az szól. */
  finish(id: string): void {
    if (this.sequencer.active !== id) return;
    this.sequencer.active = undefined;
    this.send({ type: 'sequence:done', id });
  }

  /** Szünetben és nyitott napló mellett ne hívd. */
  update(dt: number, talking = false): void {
    const done = this.sequencer.update(dt, this.out);
    if (done !== undefined) this.send({ type: 'sequence:done', id: done });
    this.send({ type: 'tick', dt, talking });
  }

  private apply(result: { state: AnyStory; commands: (StoryCommand | Story2Command)[] }): void {
    this.state = result.state;
    for (const c of result.commands) this.execute(c);
  }

  private execute(command: StoryCommand | Story2Command): void {
    switch (command.type) {
      case 'say': this.out.say(command.textId); break;
      case 'playSequence': this.sequencer.play(command.id); break;
      case 'save': this.out.save(this.state); break;
      case 'hintNotebook': break; // a napló az állapotból számolja, így betöltés után is látszik
      case 'setRadio': this.out.setRadio(command.on); break;
      case 'windowCall': this.out.effect('iceCrack'); break;
      case 'approach': this.out.effect('approach'); break;
      case 'ring': this.out.effect('doorbell'); break;
      case 'callIn': this.out.effect('callIn'); break;
      case 'hintSound': this.out.hintSound(command.clue); break;
    }
  }
}

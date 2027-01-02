import { type SequenceEffect, Sequencer } from '../sequences/Sequencer';
import { reduceChapter2, resumeChapter2 } from '../story/chapter2/machine';
import { isChapter2, type Story2Command, type Story2Event, type Story2State } from '../story/chapter2/types';
import { reduceChapter3, resumeChapter3 } from '../story/chapter3/machine';
import { isChapter3, type Story3Command, type Story3Event, type Story3State } from '../story/chapter3/types';
import { reduceChapter4, resumeChapter4 } from '../story/chapter4/machine';
import { isChapter4, type Story4Command, type Story4Event, type Story4State } from '../story/chapter4/types';
import { reduceChapter5, resumeChapter5 } from '../story/chapter5/machine';
import { isChapter5, type Story5Command, type Story5Event, type Story5State } from '../story/chapter5/types';
import { initialStory, reduceStory, resumeStory } from '../story/StoryMachine';
import type { ClueId, StoryCommand, StoryEvent, StoryState } from '../story/types';

/** Bármelyik fejezet állása. */
export type AnyStory = StoryState | Story2State | Story3State | Story4State | Story5State;
export type AnyEvent = StoryEvent | Story2Event | Story3Event | Story4Event | Story5Event;
type AnyCommand = StoryCommand | Story2Command | Story3Command | Story4Command | Story5Command;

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
    this.apply(isChapter5(from) ? resumeChapter5(from) : isChapter4(from) ? resumeChapter4(from) : isChapter3(from) ? resumeChapter3(from) : isChapter2(from) ? resumeChapter2(from) : resumeStory(from));
  }

  send(event: AnyEvent): void {
    const { state } = this;
    this.apply(isChapter5(state) ? reduceChapter5(state, event as Story5Event) : isChapter4(state) ? reduceChapter4(state, event as Story4Event) : isChapter3(state) ? reduceChapter3(state, event as Story3Event) : isChapter2(state) ? reduceChapter2(state, event as Story2Event) : reduceStory(state, event as StoryEvent));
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

  private apply(result: { state: AnyStory; commands: AnyCommand[] }): void {
    this.state = result.state;
    for (const c of result.commands) this.execute(c);
  }

  private execute(command: AnyCommand): void {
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

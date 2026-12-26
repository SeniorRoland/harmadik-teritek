import { type SequenceEffect, Sequencer } from '../sequences/Sequencer';
import { initialStory, reduceStory, resumeStory } from '../story/StoryMachine';
import type { ClueId, StoryCommand, StoryEvent, StoryResult, StoryState } from '../story/types';

export interface StoryOutput {
  say(textId: string): void;
  save(state: StoryState): void;
  effect(id: SequenceEffect): void;
  setRadio(on: boolean): void;
  hintSound(clue: ClueId): void;
}

/** Összeköti a tiszta történeti logikát a világgal: eseményt fogad, parancsot hajt végre. */
export class StoryRunner {
  state: StoryState = initialStory();
  private readonly sequencer = new Sequencer();

  constructor(private readonly out: StoryOutput) {}

  get sequence(): string | undefined { return this.sequencer.active; }
  get sequenceTime(): number { return this.sequencer.time; }

  /** Új játéknál és betöltés után egyszer hívd. */
  start(from: StoryState): void {
    this.sequencer.active = undefined;
    this.apply(resumeStory(from));
  }

  send(event: StoryEvent): void { this.apply(reduceStory(this.state, event)); }

  /** A prológus végén: a játékos megérkezett a falu utcájára. */
  finishIntro(): void {
    if (this.sequencer.active !== 'intro') return;
    this.sequencer.active = undefined;
    this.send({ type: 'sequence:done', id: 'intro' });
  }

  /** Szünetben és nyitott napló mellett ne hívd. */
  update(dt: number): void {
    const done = this.sequencer.update(dt, this.out);
    if (done !== undefined) this.send({ type: 'sequence:done', id: done });
    this.send({ type: 'tick', dt });
  }

  private apply(result: StoryResult): void {
    this.state = result.state;
    for (const c of result.commands) this.execute(c);
  }

  private execute(command: StoryCommand): void {
    switch (command.type) {
      case 'say': this.out.say(command.textId); break;
      case 'playSequence': this.sequencer.play(command.id); break;
      case 'save': this.out.save(this.state); break;
      case 'hintNotebook': break; // a napló az állapotból számolja, így betöltés után is látszik
      case 'setRadio': this.out.setRadio(command.on); break;
      case 'windowCall': this.out.effect('iceCrack'); break;
      case 'hintSound': this.out.hintSound(command.clue); break;
    }
  }
}

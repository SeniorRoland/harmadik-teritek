import { Sequencer } from '../sequences/Sequencer';
import { initialStory, reduceStory, resumeStory } from '../story/StoryMachine';
import type { StoryCommand, StoryEvent, StoryResult, StoryState } from '../story/types';

export interface StoryOutput {
  say(textId: string): void;
  save(state: StoryState): void;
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

  /** Szünetben és nyitott napló mellett ne hívd. */
  update(dt: number): void {
    const done = this.sequencer.update(dt, (id) => this.out.say(id));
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
      case 'setRadio': case 'hintSound': break; // M3: hangmotor
    }
  }
}

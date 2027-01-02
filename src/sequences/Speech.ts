import { TEXTS2 } from '../story/chapter2/texts.hu';
import { TEXTS4 } from '../story/chapter4/texts.hu';
import { TEXTS5 } from '../story/chapter5/texts.hu';
import type { Line } from '../story/chapter2/types';

export interface SpeechOutput {
  readonly busy: boolean;
  sayText(text: string, thought?: boolean): void;
  sayLine(line: { who: string; name: string; text: string }): void;
  skip(): void;
}

/** Mondatok egymás után, a megadott szünetekkel. A következő akkor szól, ha az előző felirata eltűnt. */
export class Speech {
  private lines: Line[] = [];
  private wait = 0;

  constructor(private readonly out: SpeechOutput) {}

  get busy(): boolean { return this.lines.length > 0 || this.out.busy; }

  play(lines: readonly Line[]): void {
    if (this.lines.length === 0) this.wait = lines[0]?.pause ?? 0;
    this.lines.push(...lines);
  }

  /** A mostani mondat vagy szünet végére ugrik. */
  skip(): void { this.wait = 0; this.out.skip(); }
  clear(): void { this.lines = []; this.wait = 0; }

  update(dt: number): void {
    if (this.out.busy || this.lines.length === 0 || (this.wait -= dt) > 0) return;
    const { who, textId, thought } = this.lines.shift()!, text = (TEXTS2[textId] ?? TEXTS4[textId] ?? TEXTS5[textId])!;
    if (who === 'dani') this.out.sayText(text, thought);
    // A bemutatkozás előtt is Marci bácsi szája mozog, csak a neve nem ismert.
    else this.out.sayLine({ who: who === 'man' ? 'marci' : who, name: (TEXTS2[`speaker.${who}`] ?? TEXTS5[`speaker.${who}`])!, text });
    this.wait = this.lines[0]?.pause ?? 0;
  }
}

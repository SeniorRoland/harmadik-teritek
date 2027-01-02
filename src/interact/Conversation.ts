import { CONVERSATION } from '../config';
import type { Speech } from '../sequences/Speech';
import { type Dialogue, offered, type Question } from '../story/chapter2/dialogues';
import { TEXTS2 } from '../story/chapter2/texts.hu';
import { TEXTS4 } from '../story/chapter4/texts.hu';
import { TEXTS5 } from '../story/chapter5/texts.hu';
import type { Choice } from '../ui/Choices';

export interface ConversationHost {
  /** A nyomok és a már megválaszolt kérdések. */
  known(): { clues: readonly string[]; asked: readonly string[] };
  /** A válasz végén. */
  answered(id: string): void;
  show(list: readonly Choice[], selected: number): void;
  closed(): void;
}

const NONE: readonly Choice[] = [];
const LEAVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];

/** Kérdések és válaszok. Választás: 1–4, vagy görgő és E. Aki elindul, az otthagyja a beszélgetést. */
export class Conversation {
  private dialogue: Dialogue | undefined;
  private list: Question[] = [];
  private choices: readonly Choice[] = NONE;
  private selected = 0;
  /** Amire éppen válaszolnak. */
  private asking: Question | undefined;
  private rolled = 0;

  /** `held`: nem lehet otthagyni. */
  constructor(private readonly speech: Speech, private readonly host: ConversationHost, private readonly held = false) {}

  get active(): boolean { return this.dialogue !== undefined; }
  /** A játékos választhat. */
  get choosing(): boolean { return this.active && !this.asking && !this.speech.busy; }

  /** Hány kérdés közül választhat. */
  get size(): number { return this.list.length; }

  open(dialogue: Dialogue): void {
    this.dialogue = dialogue;
    this.selected = this.rolled = 0;
    this.asking = undefined;
    this.update();
  }

  close(): void {
    if (!this.active) return;
    this.dialogue = this.asking = undefined;
    this.host.show(NONE, 0);
    this.host.closed();
  }

  update(): void {
    if (!this.dialogue) return;
    if (this.asking && !this.speech.busy) {
      const { id, ends } = this.asking;
      this.asking = undefined;
      this.selected = 0;
      this.host.answered(id);
      if (ends) { this.close(); return; }
    }
    if (!this.choosing) { this.host.show(NONE, 0); return; }
    const { clues, asked } = this.host.known(), next = offered(this.dialogue, clues, asked);
    if (next.length === 0) { this.close(); return; }
    // Beszélgetés közben is kerülhet elő nyom, vele új kérdés.
    if (next.length !== this.list.length || next.some((q, i) => q !== this.list[i])) {
      this.list = next;
      this.choices = next.map((q) => ({ text: (TEXTS2[q.textId] ?? TEXTS4[q.textId] ?? TEXTS5[q.textId])!, fresh: q.needs !== undefined }));
    }
    this.selected = Math.min(this.selected, next.length - 1);
    this.host.show(this.choices, this.selected);
  }

  press(code: string): void {
    if (!this.choosing) { if (code === 'KeyE' || code === 'Mouse0') this.speech.skip(); return; }
    const digit = /^(?:Digit|Numpad)([1-4])$/.exec(code)?.[1];
    if (digit) this.choose(Number(digit) - 1);
    else if (code === 'KeyE' || code === 'Mouse0') this.choose(this.selected);
    else if (code === 'ArrowUp') this.move(-1);
    else if (code === 'ArrowDown') this.move(1);
    else if (!this.held && LEAVE.includes(code)) this.close();
  }

  wheel(delta: number): void {
    if (!this.choosing) return;
    this.rolled = Math.sign(delta) === Math.sign(this.rolled) ? this.rolled + delta : delta;
    if (Math.abs(this.rolled) < CONVERSATION.wheelStep) return;
    this.move(Math.sign(this.rolled));
    this.rolled = 0;
  }

  private move(by: number): void {
    this.selected = Math.max(0, Math.min(this.list.length - 1, this.selected + by));
    this.host.show(this.choices, this.selected);
  }

  private choose(i: number): void {
    const q = this.list[i];
    if (!q) return;
    this.asking = q;
    this.host.show(NONE, 0);
    this.speech.play([{ who: 'dani', textId: q.textId }, ...q.answer.map((l, k) => (k === 0 && l.pause === undefined ? { ...l, pause: CONVERSATION.think } : l))]);
  }
}

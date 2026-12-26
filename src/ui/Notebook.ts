import './styles.css';
import type { ClueLog } from '../story/ClueLog';
import { TEXTS } from '../story/chapter1/texts.hu';
import { TEXTS2 } from '../story/chapter2/texts.hu';

const textOf = (id: string): string => TEXTS[id] ?? TEXTS2[id] ?? '';

/** Kockás füzet: balra a nyomok, jobbra a nyitott kérdések (SPEC 7.6), alattuk az elhangzott beszélgetések. Görgővel lapozható. */
export class Notebook {
  private readonly root = document.createElement('div');
  private readonly notes = document.createElement('ul');
  private readonly questions = document.createElement('ul');

  constructor() {
    this.root.className = 'notebook';
    this.root.hidden = true;
    this.root.append(this.notes, this.questions);
    document.querySelector('#ui')?.append(this.root);
  }

  get isOpen(): boolean { return !this.root.hidden; }

  open(log: ClueLog): void {
    const line = (textId: string, className = '') => {
      const li = document.createElement('li');
      li.textContent = textOf(textId);
      li.className = className;
      return li;
    };
    this.notes.replaceChildren(...log.notes.map((id) => line(id)));
    this.questions.replaceChildren(...log.questions.map((id) => line(id)));
    if (log.hint) this.questions.append(line(log.hint, 'hint'));
    for (const { ask, reply } of log.said ?? []) {
      const li = line(ask, 'said');
      li.textContent = `${textOf(ask)} – ${reply.map(textOf).join(' ')}`;
      this.questions.append(li);
    }
    this.root.hidden = false;
    // A legfrissebb nyom látsszon, ha már nem fér ki minden.
    this.notes.scrollTop = this.notes.scrollHeight;
    this.questions.scrollTop = 0;
  }

  scroll(delta: number): void {
    this.notes.scrollTop += delta;
    this.questions.scrollTop += delta;
  }

  close(): void { this.root.hidden = true; }
}

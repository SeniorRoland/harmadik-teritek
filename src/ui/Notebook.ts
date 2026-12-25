import './styles.css';
import type { ClueLog } from '../story/ClueLog';
import { TEXTS } from '../story/chapter1/texts.hu';

/** Kockás füzet: balra a nyomok, jobbra a nyitott kérdések (SPEC 7.6). */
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
      li.textContent = TEXTS[textId] ?? '';
      li.className = className;
      return li;
    };
    this.notes.replaceChildren(...log.notes.map((id) => line(id)));
    this.questions.replaceChildren(...log.questions.map((id) => line(id)));
    if (log.hint) this.questions.append(line(log.hint, 'hint'));
    this.root.hidden = false;
  }

  close(): void { this.root.hidden = true; }
}

import './styles.css';
import { TEXTS } from '../story/chapter1/texts.hu';

export type StartMode = 'new' | 'continue';

/** Ideiglenes indító- és szünetképernyő. Az M7-ben a teljes menü váltja le. */
export class Overlay {
  onStart: (mode: StartMode) => void = () => {};
  private readonly root = document.createElement('div');
  private readonly note = document.createElement('p');
  private readonly bar = document.createElement('progress');
  private readonly buttons: HTMLButtonElement[];

  /** Mentés esetén folytatni is lehet. Indítás után már csak a folytatás marad. */
  constructor(hasSave: boolean) {
    this.root.className = 'overlay';
    const title = document.createElement('h1');
    title.textContent = TEXTS['title.game'] ?? '';
    const button = (mode: StartMode) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = TEXTS[`menu.${mode}`] ?? '';
      b.addEventListener('click', () => {
        this.note.textContent = '';
        resume.hidden = false;
        fresh.hidden = true;
        this.onStart(mode);
      });
      return b;
    };
    const resume = button('continue'), fresh = button('new');
    resume.hidden = !hasSave;
    this.buttons = [resume, fresh];
    for (const b of this.buttons) b.disabled = true;
    this.root.append(title, resume, fresh, this.bar, this.note);
    document.querySelector('#ui')?.append(this.root);
  }

  /** A betöltés állása, 0..1. A végén indítható a játék. */
  setProgress(done: number): void {
    this.bar.value = done;
    this.bar.hidden = done >= 1;
    for (const b of this.buttons) b.disabled = done < 1;
  }

  setVisible(on: boolean): void { this.root.hidden = !on; }
  showRetry(): void { this.note.textContent = 'A böngésző még nem adta át az egeret. Kattints újra.'; }
}

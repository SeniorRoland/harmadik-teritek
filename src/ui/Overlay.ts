import './styles.css';
import { TEXTS } from '../story/chapter1/texts.hu';

/** Ideiglenes indító- és szünetképernyő. Az M7-ben a teljes menü váltja le. */
export class Overlay {
  onStart: () => void = () => {};
  private readonly root = document.createElement('div');
  private readonly note = document.createElement('p');

  constructor() {
    this.root.className = 'overlay';
    const title = document.createElement('h1');
    title.textContent = TEXTS['title.game'] ?? '';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = TEXTS['menu.new'] ?? '';
    button.addEventListener('click', () => {
      button.textContent = TEXTS['menu.continue'] ?? '';
      this.note.textContent = '';
      this.onStart();
    });
    this.root.append(title, button, this.note);
    document.querySelector('#ui')?.append(this.root);
  }

  setVisible(on: boolean): void { this.root.hidden = !on; }
  showRetry(): void { this.note.textContent = 'A böngésző még nem adta át az egeret. Kattints újra.'; }
}

import './styles.css';
import { TEXTS } from '../story/chapter1/texts.hu';
import { SubtitleQueue } from './SubtitleQueue';

export class Subtitles {
  private readonly queue = new SubtitleQueue();
  private readonly root = document.createElement('p');
  private shown = '';

  /** `onShow`: akkor szól, amikor a felirat ténylegesen megjelenik; üres szöveg, amikor eltűnik. */
  constructor(private readonly onShow: (text: string) => void = () => {}) {
    this.root.className = 'subtitle';
    this.root.setAttribute('role', 'status');
    document.querySelector('#ui')?.append(this.root);
  }

  say(textId: string): void {
    const text = TEXTS[textId];
    if (text) this.queue.push(text);
  }

  update(dt: number): void {
    this.queue.update(dt);
    if (this.queue.current === this.shown) return;
    this.shown = this.queue.current;
    this.root.textContent = this.shown;
    this.onShow(this.shown);
  }

  clear(): void { this.queue.clear(); this.update(0); }
}

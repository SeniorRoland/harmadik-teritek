import './styles.css';
import { TEXTS } from '../story/chapter1/texts.hu';
import { TEXTS2 } from '../story/chapter2/texts.hu';
import { SubtitleQueue } from './SubtitleQueue';

/** Egy szereplő mondata: a felirat elején a neve áll, a hangja és a szája a `who` szerint mozog. */
export interface SpokenLine { who: string; name: string; text: string }

export class Subtitles {
  private readonly lines = new Map<string, SpokenLine>();
  private readonly queue = new SubtitleQueue();
  private readonly root = document.createElement('p');
  private shown = '';

  /** `onShow`: akkor szól, amikor a felirat ténylegesen megjelenik; üres szöveg, amikor eltűnik. */
  constructor(private readonly onShow: (text: string, who?: string) => void = () => {}) {
    this.root.className = 'subtitle';
    this.root.setAttribute('role', 'status');
    document.querySelector('#ui')?.append(this.root);
  }

  say(textId: string): void {
    const text = TEXTS[textId] ?? TEXTS2[textId];
    if (text) this.queue.push(text);
  }

  /** Dani mondata, kész szövegként. */
  sayText(text: string): void { this.queue.push(text); }

  /** Szereplő mondata. */
  sayLine(line: SpokenLine): void {
    const shown = `${line.name}: ${line.text}`;
    this.lines.set(shown, line);
    this.queue.push(shown);
  }

  get busy(): boolean { return this.queue.current !== ''; }

  /** Továbblép a következő feliratra. */
  skip(): void { this.queue.skip(); this.update(0); }

  update(dt: number): void {
    this.queue.update(dt);
    if (this.queue.current === this.shown) return;
    this.shown = this.queue.current;
    this.root.textContent = this.shown;
    const line = this.lines.get(this.shown);
    this.onShow(line?.text ?? this.shown, line?.who);
  }

  clear(): void { this.queue.clear(); this.update(0); }
}

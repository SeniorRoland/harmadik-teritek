import './styles.css';
import { TEXTS } from '../story/chapter1/texts.hu';
import { TEXTS2 } from '../story/chapter2/texts.hu';
import { TEXTS3 } from '../story/chapter3/texts.hu';
import { TEXTS4 } from '../story/chapter4/texts.hu';
import { TEXTS5 } from '../story/chapter5/texts.hu';
import { ALOUD3 } from '../story/chapter3/types';
import { partsOf, SubtitleQueue } from './SubtitleQueue';

/** Egy szereplő mondata: a felirat elején a neve áll, a hangja és a szája a `who` szerint mozog. */
export interface SpokenLine { who: string; name: string; text: string }

export class Subtitles {
  private readonly lines = new Map<string, SpokenLine>();
  private readonly thoughts = new Set<string>();
  private readonly aloud = new Set<string>();
  private readonly queue = new SubtitleQueue();
  private readonly root = document.createElement('p');
  private shown = '';

  /** `onShow`: akkor szól, amikor a felirat ténylegesen megjelenik; üres szöveg, amikor eltűnik. `aloud`: Dani hangosan mondja. */
  constructor(private readonly onShow: (text: string, who?: string, aloud?: boolean) => void = () => {}) {
    this.root.className = 'subtitle';
    this.root.setAttribute('role', 'status');
    document.querySelector('#ui')?.append(this.root);
  }

  say(textId: string): void {
    const text = TEXTS[textId] ?? TEXTS2[textId] ?? TEXTS3[textId] ?? TEXTS4[textId] ?? TEXTS5[textId];
    if (!text) return;
    if (ALOUD3.has(textId)) for (const part of partsOf(text)) this.aloud.add(part);
    this.sayText(text);
  }

  /** Új nyomnál a korábbi nyomok még ki nem írt mondatai elmaradnak: a naplóban úgyis ott vannak, itt csak torlódnának. */
  sayClue(textId: string): void { this.queue.drop(); this.say(textId); }

  /** Dani mondata, kész szövegként. A gondolat dőlt betűs, hogy a beszélgetésben elváljon attól, amit kimond. */
  sayText(text: string, thought = false): void {
    for (const part of partsOf(text)) {
      if (thought) this.thoughts.add(part);
      this.queue.push(part);
    }
  }

  /** Szereplő mondata. */
  sayLine(line: SpokenLine): void {
    for (const text of partsOf(line.text)) {
      const shown = `${line.name}: ${text}`;
      this.lines.set(shown, { ...line, text });
      this.queue.push(shown);
    }
  }

  get busy(): boolean { return this.queue.current !== ''; }

  /** Továbblép a következő feliratra. */
  skip(): void { this.queue.skip(); this.update(0); }

  update(dt: number): void {
    this.queue.update(dt);
    if (this.queue.current === this.shown) return;
    this.shown = this.queue.current;
    this.root.textContent = this.shown;
    this.root.classList.toggle('thought', this.thoughts.has(this.shown));
    const line = this.lines.get(this.shown);
    this.onShow(line?.text ?? this.shown, line?.who, this.aloud.has(this.shown));
  }

  clear(): void { this.queue.clear(); this.update(0); }
}

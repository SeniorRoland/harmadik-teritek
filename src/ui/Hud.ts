import { TEXTS } from '../story/chapter1/texts.hu';
import { TEXTS4 } from '../story/chapter4/texts.hu';
import { type KeyContext, keyHints } from './keyHints';
import './styles.css';

/** Célzópont: 4 px-es pont, amely célzáskor gyűrűvé nyílik, mellette egy szó (SPEC 7.3). */
export class Hud {
  private readonly root = document.createElement('div');
  private readonly word = document.createElement('span');
  private readonly keys = document.createElement('div');
  private shown = '';
  private on = false;
  private text = '';

  constructor() {
    this.root.className = 'crosshair';
    this.root.hidden = true;
    this.root.append(document.createElement('i'), this.word);
    this.keys.className = 'keys';
    this.keys.hidden = true;
    document.querySelector('#ui')?.append(this.root, this.keys);
  }

  setVisible(on: boolean): void { this.root.hidden = !on; }

  /** A most használható gombok a képernyő alján. Minden képkockában hívható: csak változáskor nyúl a DOM-hoz. */
  setKeys(context: KeyContext | undefined): void {
    const list = context ? keyHints(context) : [], shown = list.map((h) => `${h.key}|${h.word}|${h.due ?? false}`).join();
    if (shown === this.shown) return;
    this.shown = shown;
    this.keys.hidden = list.length === 0;
    this.keys.replaceChildren(...list.map(({ key, word, due }) => {
      const item = document.createElement('span'), kbd = document.createElement('kbd');
      item.classList.toggle('due', due === true);
      kbd.textContent = TEXTS[key] ?? key;
      item.append(kbd, TEXTS[word] ?? TEXTS4[word] ?? word);
      return item;
    }));
  }

  /** Minden képkockában hívható: csak változáskor nyúl a DOM-hoz. */
  setTarget(on: boolean, text = ''): void {
    if (on !== this.on) this.root.classList.toggle('target', this.on = on);
    if (text !== this.text) this.word.textContent = this.text = text;
  }
}

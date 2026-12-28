import type { KeyHint } from '../sequences/AtticStage';
import { TEXTS } from '../story/chapter1/texts.hu';
import './styles.css';

/** Célzópont: 4 px-es pont, amely célzáskor gyűrűvé nyílik, mellette egy szó (SPEC 7.3). */
export class Hud {
  private readonly root = document.createElement('div');
  private readonly word = document.createElement('span');
  private readonly keys = document.createElement('div');
  private hint: KeyHint | undefined;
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

  /** A most használható billentyűk a képernyő szélén. */
  setKeys(hint: KeyHint | undefined): void {
    if (hint === this.hint) return;
    this.hint = hint;
    this.keys.hidden = hint === undefined;
    this.keys.replaceChildren(...(hint ?? []).map(([key, word]) => {
      const item = document.createElement('span'), kbd = document.createElement('kbd');
      kbd.textContent = key;
      item.append(kbd, TEXTS[word] ?? word);
      return item;
    }));
  }

  /** Minden képkockában hívható: csak változáskor nyúl a DOM-hoz. */
  setTarget(on: boolean, text = ''): void {
    if (on !== this.on) this.root.classList.toggle('target', this.on = on);
    if (text !== this.text) this.word.textContent = this.text = text;
  }
}

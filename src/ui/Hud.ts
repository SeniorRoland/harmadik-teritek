import './styles.css';

/** Célzópont: 4 px-es pont, amely célzáskor gyűrűvé nyílik, mellette egy szó (SPEC 7.3). */
export class Hud {
  private readonly root = document.createElement('div');
  private readonly word = document.createElement('span');
  private on = false;
  private text = '';

  constructor() {
    this.root.className = 'crosshair';
    this.root.hidden = true;
    this.root.append(document.createElement('i'), this.word);
    document.querySelector('#ui')?.append(this.root);
  }

  setVisible(on: boolean): void { this.root.hidden = !on; }

  /** Minden képkockában hívható: csak változáskor nyúl a DOM-hoz. */
  setTarget(on: boolean, text = ''): void {
    if (on !== this.on) this.root.classList.toggle('target', this.on = on);
    if (text !== this.text) this.word.textContent = this.text = text;
  }
}

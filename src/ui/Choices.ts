import './styles.css';

export interface Choice { text: string; /** Új nyomból nyílt: alá van húzva. */ fresh: boolean }

/** A választható mondatok a kép alján, számozva. */
export class Choices {
  private readonly root = document.createElement('ol');
  private shown = '';

  constructor() {
    this.root.className = 'choices';
    this.root.hidden = true;
    document.querySelector('#ui')?.append(this.root);
  }

  /** Minden képkockában hívható: csak változáskor nyúl a DOM-hoz. Üres lista elrejti. */
  show(list: readonly Choice[], selected: number): void {
    const key = list.length ? `${selected}|${list.map((c) => c.text).join('|')}` : '';
    if (key === this.shown) return;
    this.shown = key;
    this.root.hidden = list.length === 0;
    this.root.replaceChildren(...list.map((c, i) => {
      const li = document.createElement('li'), text = document.createElement('span');
      text.textContent = c.text;
      li.append(text);
      li.classList.toggle('selected', i === selected);
      li.classList.toggle('fresh', c.fresh);
      return li;
    }));
  }
}

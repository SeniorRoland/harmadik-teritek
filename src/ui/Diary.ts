import './styles.css';
import { DIARY_UI } from '../config';
import { DIARY, type DiaryEntry, RIBBON } from '../story/chapter3/diary';
import { TEXTS3 } from '../story/chapter3/texts.hu';

const element = (tag: string, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
/** Mindig ugyanaz a kézírás ugyanahhoz a lapszámhoz. */
const jitter = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };

/** Szavanként kicsit máshogy dől és ugrál: a `shake` szerint egyre bizonytalanabb a kéz. */
function written(text: string, shake: number, seed: number): HTMLElement[] {
  return text.split(' ').map((word, i) => {
    const span = element('span', '', word), k = seed * 31 + i;
    span.style.transform = `translateY(${(jitter(k) * (0.02 + 0.09 * shake)).toFixed(3)}em) rotate(${(jitter(k + 0.5) * (0.4 + 2.6 * shake)).toFixed(2)}deg)`;
    span.style.marginRight = `${(0.3 + jitter(k + 0.25) * 0.07 * (1 + shake)).toFixed(3)}em`;
    return span;
  });
}

/** Antal naplója: kockás füzet, oldalpáronként lapozható. Közben a játékidő megy tovább. */
export class Diary {
  private readonly root = element('div', 'diary');
  private readonly left = element('ul');
  private readonly right = element('ul');
  private readonly back = element('span', 'turn');
  private readonly next = element('span', 'turn');
  private readonly flash = element('div', 'flash');
  page = RIBBON;

  constructor() {
    this.root.hidden = true;
    const pager = element('div', 'pager'), leave = element('span');
    this.back.append('‹ ', element('kbd', '', 'A'));
    leave.append(element('kbd', '', 'E'));
    this.next.append(element('kbd', '', 'D'), ' ›');
    pager.append(this.back, leave, this.next);
    this.root.append(this.left, this.right, pager);
    document.querySelector('#ui')?.append(this.root, this.flash);
  }

  get isOpen(): boolean { return !this.root.hidden; }

  /** A szalagnál nyílik ki. */
  open(): void { this.root.hidden = false; this.show(RIBBON); }
  close(): void { this.root.hidden = true; }

  /** Igaz, ha lapozott. */
  turn(by: number): boolean {
    const page = Math.max(0, Math.min(DIARY.length - 1, this.page + by));
    if (page === this.page) return false;
    this.show(page);
    for (const side of [this.left, this.right]) side.animate([{ opacity: 0, transform: `translateX(${by * 18}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
    return true;
  }

  /** A telefon vakuja. */
  photograph(): void { this.flash.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: DIARY_UI.flash * 1000, easing: 'ease-out' }); }

  private show(page: number): void {
    this.page = page;
    const { left, right, coverId, ribbon } = DIARY[page]!;
    this.left.replaceChildren(...(coverId ? [this.cover(TEXTS3[coverId]!)] : left.map((e, i) => this.entry(e, page * 20 + i))));
    this.right.replaceChildren(...right.map((e, i) => this.entry(e, page * 20 + 10 + i)));
    this.root.classList.toggle('ribbon', ribbon === true);
    this.back.classList.toggle('off', page === 0);
    this.next.classList.toggle('off', page === DIARY.length - 1);
  }

  private cover(text: string): HTMLElement {
    const li = element('li', 'cover');
    li.append(...written(text, 0, 3));
    return li;
  }

  private entry({ date, textId, shake }: DiaryEntry, seed: number): HTMLElement {
    const li = element('li'), day = element('b');
    day.append(...written(date, shake * 0.6, seed + 0.3));
    li.append(day, ...(textId ? written(TEXTS3[textId]!, shake, seed) : []));
    return li;
  }
}

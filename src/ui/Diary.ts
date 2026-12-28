import './styles.css';
import { DIARY_UI } from '../config';
import { DIARY, type DiaryEntry, type DiarySaying, RIBBON } from '../story/chapter3/diary';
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

export type DiarySpot = DiarySaying | 'back' | 'next';

/** Antal naplója: kockás füzet, oldalpáronként lapozható. Saját mutatója van, mert az egérzár alatt a rendszeré nem látszik. */
export class Diary {
  private readonly root = element('div', 'diary');
  private readonly left = element('ul');
  private readonly right = element('ul');
  private readonly back = element('span', 'turn');
  private readonly next = element('span', 'turn');
  private readonly flash = element('div', 'flash');
  private readonly pointer = element('i', 'pointer');
  /** A mutató helye a füzeten, képpontban. */
  private readonly at = { x: 0, y: 0 };
  /** Amire a mutató rákattinthat: a jelentéssel bíró bejegyzések és a két nyíl. */
  private spots: { element: HTMLElement; is: DiarySpot }[] = [];
  private saying = false;
  page = RIBBON;

  constructor() {
    this.root.hidden = true;
    const pager = element('div', 'pager'), leave = element('span');
    this.back.append('‹ ', element('kbd', '', 'A'));
    leave.append(element('kbd', '', 'Tab'));
    this.next.append(element('kbd', '', 'D'), ' ›');
    pager.append(this.back, leave, this.next);
    this.root.append(this.left, this.right, pager, this.pointer);
    document.querySelector('#ui')?.append(this.root, this.flash);
  }

  get isOpen(): boolean { return !this.root.hidden; }

  /** A szalagnál nyílik ki. */
  open(): void {
    this.root.hidden = false;
    this.saying = false;
    const { width, height } = this.root.getBoundingClientRect();
    this.at.x = width * DIARY_UI.pointer.x;
    this.at.y = height * DIARY_UI.pointer.y;
    this.show(RIBBON);
  }
  close(): void { this.root.hidden = true; }

  /** A mutató elmozdul; a füzeten marad. */
  move(dx: number, dy: number): void {
    const { width, height } = this.root.getBoundingClientRect();
    this.at.x = Math.max(0, Math.min(width, this.at.x + dx));
    this.at.y = Math.max(0, Math.min(height, this.at.y + dy));
    this.aim();
  }

  /** Mire mutat most. Amíg Dani beszél, semmire. */
  pick(): DiarySpot | undefined { return this.aim()?.is; }

  /** Dani egy bejegyzésről beszél: addig nem lehet lapozni, és a szöveg ki van emelve. */
  speaking(what: DiarySaying | undefined): void {
    this.saying = what !== undefined;
    for (const s of this.spots) s.element.classList.toggle('saying', s.is === what);
    this.arrows();
    this.aim();
  }

  private aim(): { element: HTMLElement; is: DiarySpot } | undefined {
    const { root, at, pointer } = this, r = root.getBoundingClientRect(), x = r.left + at.x, y = r.top + at.y;
    const over = this.saying ? undefined : this.spots.find(({ element: e, is }) => {
      const b = e.getBoundingClientRect();
      return !(is === 'back' && this.page === 0) && !(is === 'next' && this.page === DIARY.length - 1) && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
    });
    for (const s of this.spots) s.element.classList.toggle('hot', s === over);
    pointer.classList.toggle('hand', over !== undefined);
    pointer.style.transform = `translate(${at.x}px, ${at.y}px)`;
    return over;
  }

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

  private arrows(): void {
    this.back.classList.toggle('off', this.saying || this.page === 0);
    this.next.classList.toggle('off', this.saying || this.page === DIARY.length - 1);
  }

  private show(page: number): void {
    this.page = page;
    this.spots = [{ element: this.back, is: 'back' }, { element: this.next, is: 'next' }];
    const { left, right, coverId, ribbon } = DIARY[page]!;
    this.left.replaceChildren(...(coverId ? [this.cover(TEXTS3[coverId]!)] : left.map((e, i) => this.entry(e, page * 20 + i))));
    this.right.replaceChildren(...right.map((e, i) => this.entry(e, page * 20 + 10 + i)));
    this.root.classList.toggle('ribbon', ribbon === true);
    this.arrows();
    this.aim();
  }

  private cover(text: string): HTMLElement {
    const li = element('li', 'cover');
    li.append(...written(text, 0, 3));
    return li;
  }

  private entry({ date, textId, shake, says }: DiaryEntry, seed: number): HTMLElement {
    const li = element('li'), day = element('b');
    day.append(...written(date, shake * 0.6, seed + 0.3));
    li.append(day, ...(textId ? written(TEXTS3[textId]!, shake, seed) : []));
    if (says) this.spots.push({ element: li, is: says });
    return li;
  }
}

import './styles.css';
import { NOTEBOOK } from '../config';
import type { ClueLog } from '../story/ClueLog';
import { TEXTS } from '../story/chapter1/texts.hu';
import { TEXTS2 } from '../story/chapter2/texts.hu';
import { TEXTS3 } from '../story/chapter3/texts.hu';
import { TEXTS4 } from '../story/chapter4/texts.hu';
import { TEXTS5 } from '../story/chapter5/texts.hu';
import { paginate } from './pages';

const textOf = (id: string): string => TEXTS[id] ?? TEXTS2[id] ?? TEXTS3[id] ?? TEXTS4[id] ?? TEXTS5[id] ?? '';
const element = (tag: string, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

/**
 * Kockás füzet: balra a nyomok, jobbra a nyitott kérdések (SPEC 7.6), alattuk az elhangzott beszélgetések.
 * Ami nem fér ki, a következő oldalpárra kerül. Lapozás: A és D, a nyilak vagy a görgő.
 */
export class Notebook {
  private readonly root = element('div', 'notebook');
  private readonly notes = element('ul');
  private readonly questions = element('ul');
  private readonly pager = element('div', 'pager');
  private readonly back = element('span', 'turn');
  private readonly count = element('span');
  private readonly next = element('span', 'turn');
  /** Melyik sor hányadik oldalpáron van. */
  private readonly pages = new Map<HTMLElement, number>();
  private page = 0;
  private last = 0;
  private rolled = 0;

  constructor() {
    this.root.hidden = true;
    this.back.append('‹ ', element('kbd', '', 'A'));
    this.next.append(element('kbd', '', 'D'), ' ›');
    this.pager.append(this.back, this.count, this.next);
    this.root.append(this.notes, this.questions, this.pager);
    document.querySelector('#ui')?.append(this.root);
    addEventListener('resize', () => { if (this.isOpen) this.layOut(); });
  }

  get isOpen(): boolean { return !this.root.hidden; }

  /** Hány oldalpáros. */
  get spreads(): number { return this.last + 1; }

  open(log: ClueLog): void {
    this.notes.replaceChildren(...log.notes.map((id) => element('li', '', textOf(id))));
    this.questions.replaceChildren(...log.questions.map((id) => element('li', '', textOf(id))));
    const hint = log.hint && element('li', 'hint', textOf(log.hint));
    if (hint) this.questions.append(hint);
    for (const { ask, reply, withPrevious } of log.said ?? [])
      this.questions.append(element('li', withPrevious ? 'said together' : 'said', `${textOf(ask)} – ${reply.map(textOf).join(' ')}`));
    this.root.hidden = false;
    this.rolled = 0;
    this.layOut();
    // Ott nyílik ki, ahol a segítség, annak híján ahol a legfrissebb nyom áll.
    const first = hint || this.notes.lastElementChild as HTMLElement | null;
    this.show((first && this.pages.get(first)) ?? 0);
  }

  press(code: string): void {
    if (code === 'KeyD' || code === 'ArrowRight') this.turn(1);
    else if (code === 'KeyA' || code === 'ArrowLeft') this.turn(-1);
  }

  scroll(delta: number): void {
    this.rolled = Math.sign(delta) === Math.sign(this.rolled) ? this.rolled + delta : delta;
    if (Math.abs(this.rolled) < NOTEBOOK.wheelStep) return;
    this.turn(Math.sign(this.rolled));
    this.rolled = 0;
  }

  close(): void { this.root.hidden = true; }

  private turn(by: number): void {
    const page = Math.max(0, Math.min(this.last, this.page + by));
    if (page === this.page) return;
    this.show(page);
    for (const side of [this.notes, this.questions])
      side.animate([{ opacity: 0, transform: `translateX(${by * NOTEBOOK.slide}px)` }, { opacity: 1, transform: 'none' }], { duration: NOTEBOOK.turnTime * 1000, easing: 'ease-out' });
  }

  /** Minden sort megmér, és oldalpárokra osztja őket. */
  private layOut(): void {
    this.pages.clear();
    this.last = 0;
    for (const side of [this.notes, this.questions]) {
      const items = [...side.children] as HTMLElement[], style = getComputedStyle(side), gap = parseFloat(style.rowGap) || 0;
      for (const li of items) li.hidden = false;
      const room = side.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) + gap;
      const pages = paginate(items.map((li) => ({ height: li.offsetHeight + gap, withPrevious: li.classList.contains('together') })), room);
      items.forEach((li, i) => this.pages.set(li, pages[i]!));
      this.last = Math.max(this.last, pages.at(-1) ?? 0);
    }
    this.show(Math.min(this.page, this.last));
  }

  private show(page: number): void {
    this.page = page;
    for (const [li, on] of this.pages) li.hidden = on !== page;
    this.pager.hidden = this.last === 0;
    this.count.textContent = `${page + 1} / ${this.last + 1}`;
    this.back.classList.toggle('off', page === 0);
    this.next.classList.toggle('off', page === this.last);
  }
}

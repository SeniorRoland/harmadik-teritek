import './styles.css';
import assets from '../../ASSETS.md?raw';
import { SETTINGS } from '../config';
import { displayExponent, type Settings, SLIDERS, type SliderKey, type SubtitleSize, SWITCHES } from '../core/Settings';
import type { QualityLevel } from '../render/quality';
import { TEXTS } from '../story/chapter1/texts.hu';
import { TEXTS2 } from '../story/chapter2/texts.hu';
import { TEXTS3 } from '../story/chapter3/texts.hu';
import { TEXTS4 } from '../story/chapter4/texts.hu';
import { type ModelCredit, parseCredits } from './credits';

export type StartMode = 'new' | 'continue' | 'chapter2' | 'chapter3' | 'chapter4';
type Page = 'main' | 'settings' | 'credits' | 'brightness' | 'confirm';

export interface MenuHost {
  /** Van folytatható mentés. */
  hasSave: boolean;
  /** A legtávolabbi fejezet, ameddig a játékos eljutott. */
  reached: number;
  settings: Settings;
  quality(): QualityLevel;
  setQuality(level: QualityLevel): void;
  /** Egy beállítás megváltozott. */
  changed(): void;
}

const text = (id: string) => TEXTS[id] ?? TEXTS2[id] ?? TEXTS3[id] ?? TEXTS4[id] ?? '';
const QUALITIES: readonly QualityLevel[] = ['low', 'medium', 'high'];
const SIZES = Object.keys(SETTINGS.subtitleScale) as SubtitleSize[];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}

/** Főmenü, és indítás után szünetmenü: beállítások, készítők, az első indítás fényereje. */
export class Menu {
  /** Kattintásból hívódik, így kérhető benne egérzár és hang. */
  onStart: (mode: StartMode) => void = () => {};
  onQuit: () => void = () => {};
  private readonly root = el('div', { className: 'overlay title' });
  private readonly note = el('p');
  private readonly bar = el('progress');
  private readonly resume = this.button('menu.continue', () => this.start('continue'));
  private readonly fresh = this.button('menu.new', () => this.newGame('new'));
  private readonly second = this.button('menu.chapter2', () => this.newGame('chapter2'));
  private readonly third = this.button('menu.chapter3', () => this.newGame('chapter3'));
  private readonly fourth = this.button('menu.chapter4', () => this.newGame('chapter4'));
  private readonly quit = this.button('menu.quit', () => this.onQuit());
  private readonly headphones = el('p', { className: 'small', textContent: text('menu.headphones') });
  private readonly pages: Record<Page, HTMLElement>;
  private readonly refreshers: (() => void)[] = [];
  private page: Page = 'main';
  private started = false;
  /** Amit a rákérdezés után indítunk. */
  private wanted: StartMode = 'new';

  constructor(private readonly host: MenuHost) {
    this.resume.hidden = !host.hasSave;
    this.second.hidden = host.reached < 2;
    this.third.hidden = host.reached < 3;
    this.fourth.hidden = host.reached < 4;
    this.quit.hidden = true;
    this.resume.disabled = this.fresh.disabled = this.second.disabled = this.third.disabled = this.fourth.disabled = true;
    this.pages = {
      main: el('section', {},
        el('h1', { textContent: text('title.game') }), this.resume, this.fresh, this.second, this.third, this.fourth,
        this.button('menu.settings', () => this.open('settings')), this.button('menu.credits', () => this.open('credits')), this.quit,
        this.bar, this.headphones, this.note),
      settings: this.settingsPage(),
      credits: this.creditsPage(),
      brightness: this.brightnessPage(),
      confirm: el('section', {}, el('p', { textContent: text('menu.overwrite') }), el('div', { className: 'row' },
        this.button('menu.yes', () => this.calibrate()), this.button('menu.no', () => this.open('main')))),
    };
    this.root.append(...Object.values(this.pages));
    this.open('main');
    document.querySelector('#ui')?.append(this.root);
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && !this.root.hidden && this.page !== 'main') this.open('main'); });
  }

  /** A betöltés állása, 0..1. A végén indítható a játék. */
  setProgress(done: number): void {
    this.bar.value = done;
    this.bar.hidden = done >= 1;
    this.resume.disabled = this.fresh.disabled = this.second.disabled = this.third.disabled = this.fourth.disabled = done < 1;
  }

  setVisible(on: boolean): void {
    this.root.hidden = !on;
    if (on) this.open('main');
  }
  showRetry(): void { this.note.textContent = 'A böngésző még nem adta át az egeret. Kattints újra.'; }

  private open(page: Page): void {
    this.page = page;
    for (const [id, e] of Object.entries(this.pages)) e.hidden = id !== page;
    // A minőséget közben a mérés is megváltoztathatta.
    for (const refresh of this.refreshers) refresh();
    this.pages[page].scrollTop = 0;
  }

  private newGame(mode: StartMode): void { this.wanted = mode; if (this.host.hasSave) this.open('confirm'); else this.calibrate(); }
  private calibrate(): void { if (this.host.settings.calibrated) this.start(this.wanted); else this.open('brightness'); }

  private start(mode: StartMode): void {
    this.note.textContent = '';
    if (!this.started) {
      this.started = true;
      this.fresh.hidden = this.second.hidden = this.third.hidden = this.fourth.hidden = this.headphones.hidden = true;
      this.resume.hidden = this.quit.hidden = false;
      this.root.classList.remove('title');
    }
    this.open('main');
    this.onStart(mode);
  }

  private button(id: string, onClick: () => void): HTMLButtonElement {
    const b = el('button', { type: 'button', textContent: text(id) });
    b.addEventListener('click', onClick);
    return b;
  }

  private slider(key: SliderKey): HTMLElement {
    const { min, max, step, unit } = SETTINGS[key], { settings } = this.host;
    const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step) });
    const value = el('output');
    const show = () => {
      input.value = String(settings[key]);
      value.textContent = unit === '°' ? `${settings[key]}°` : `${Math.round(settings[key] * 100)}%`;
    };
    input.addEventListener('input', () => { settings[key] = input.valueAsNumber; this.host.changed(); show(); });
    this.refreshers.push(show);
    return el('label', {}, el('span', { textContent: text(`settings.${key}`) }), input, value);
  }

  private select<T extends string>(id: string, options: readonly T[], label: (o: T) => string, get: () => T, set: (o: T) => void): HTMLElement {
    const input = el('select', {}, ...options.map((o) => el('option', { value: o, textContent: text(label(o)) })));
    input.addEventListener('change', () => set(input.value as T));
    this.refreshers.push(() => { input.value = get(); });
    return el('label', {}, el('span', { textContent: text(id) }), input);
  }

  private settingsPage(): HTMLElement {
    const { host } = this, { settings } = host;
    const [fov, sensitivity, brightness, ...volumes] = SLIDERS.map((key) => this.slider(key));
    const switches = SWITCHES.map((key) => {
      const input = el('input', { type: 'checkbox' });
      input.addEventListener('change', () => { settings[key] = input.checked; host.changed(); });
      this.refreshers.push(() => { input.checked = settings[key]; });
      return el('label', {}, el('span', { textContent: text(`settings.${key}`) }), input);
    });
    return el('section', { className: 'form' },
      el('h2', { textContent: text('menu.settings') }),
      this.select('settings.quality', QUALITIES, (q) => `quality.${q}`, () => host.quality(), (q) => host.setQuality(q)),
      fov!, sensitivity!, brightness!, ...volumes,
      this.select('settings.subtitles', SIZES, (s) => `size.${s}`, () => settings.subtitles, (s) => { settings.subtitles = s; host.changed(); }),
      ...switches, this.button('menu.back', () => this.open('main')));
  }

  /** A két jel ugyanazt a fényerő-görbét kapja, mint a játék képe. */
  private brightnessPage(): HTMLElement {
    const { settings } = this.host;
    const marks = SETTINGS.marks.map((level) => {
      const mark = el('i');
      this.refreshers.push(() => {
        const v = 255 * level ** displayExponent(settings.brightness);
        mark.style.backgroundColor = `rgb(${v} ${v} ${v})`;
      });
      return mark;
    });
    const slider = this.slider('brightness');
    slider.addEventListener('input', () => { for (const refresh of this.refreshers) refresh(); });
    return el('section', { className: 'form calibrate' },
      el('div', { className: 'marks' }, ...marks), el('p', { textContent: text('settings.calibrate') }), slider,
      this.button('menu.next', () => { settings.calibrated = true; this.host.changed(); this.start(this.wanted); }));
  }

  private creditsPage(): HTMLElement {
    const { models, textures, sounds } = parseCredits(assets);
    const link = (href: string, label: string) => (href ? el('a', { href, target: '_blank', rel: 'noopener', textContent: label }) : label);
    const model = (m: ModelCredit) => el('li', {},
      link(m.url, m.name), m.author ? `: ${m.author}, ` : ': ',
      link(m.licenseFile && import.meta.env.BASE_URL + m.licenseFile, m.license), m.changes ? el('small', { textContent: m.changes }) : '');
    const list = (id: string, items: Node[]) => [el('h3', { textContent: text(id) }), el('ul', {}, ...items)];
    const plain = (lines: string[]) => lines.map((l) => el('li', { textContent: l }));
    return el('section', { className: 'credits' },
      el('h2', { textContent: text('menu.credits') }),
      el('div', {}, ...list('credits.models', models.map(model)), ...list('credits.textures', plain(textures)), ...list('credits.sounds', plain(sounds))),
      this.button('menu.back', () => this.open('main')));
  }
}

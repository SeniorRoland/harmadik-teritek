import './styles.css';
import { LEDGER_UI as U } from '../config';
import { LEDGER, ledgerCanvas, type LedgerId } from '../world/mine/ledger';

const element = (tag: string, className = '') => Object.assign(document.createElement(tag), { className });

/** Kinyitott könyv vagy térkép az üzemben. Ugyanaz a mutatója, mint Papa naplójának; a jobb gomb a mutató helyén nagyít. */
export class LedgerView {
  private readonly root = element('div', 'ledger');
  private readonly page = element('div', 'page');
  private readonly bands = element('div', 'bands');
  private readonly beside = element('div', 'beside');
  private readonly pointer = element('i', 'pointer');
  /** A mutató helye a lapon, a lap méretének arányában. */
  private readonly at = { x: 0, y: 0 };
  private readonly canvases = new Map<LedgerId, HTMLCanvasElement>();
  /** Lehet-e most sort választani. */
  private choosing = false;
  private magnified = false;
  id: LedgerId | undefined;

  constructor() {
    this.root.hidden = true;
    const frame = element('div', 'frame');
    frame.append(this.page);
    this.root.append(frame, this.beside, this.pointer);
    document.querySelector('#ui')?.append(this.root);
  }

  get isOpen(): boolean { return this.id !== undefined; }

  /** `solved`: a már megtalált sor alá van húzva. */
  open(id: LedgerId, solved: number | undefined): void {
    this.id = id;
    let canvas = this.canvases.get(id);
    if (!canvas) this.canvases.set(id, canvas = ledgerCanvas(id, U.pixels));
    const { aspect, areas } = LEDGER[id];
    this.root.style.setProperty('--aspect', String(aspect));
    this.root.classList.toggle('map', id === 'mineMap');
    this.root.classList.toggle('sheet', id === 'floodPlan' || id === 'defector' || id === 'ottoNote');
    this.bands.replaceChildren(...areas.map((a, i) => {
      const band = element('i');
      for (const [side, share] of [['left', a.x], ['top', a.y], ['width', a.w], ['height', a.h]] as const) band.style[side] = `${share * 100}%`;
      band.classList.toggle('solved', i === solved);
      return band;
    }));
    this.page.replaceChildren(canvas, this.bands);
    this.beside.replaceChildren();
    this.root.hidden = false;
    this.at.x = U.pointer.x;
    this.at.y = U.pointer.y;
    this.zoom(false);
    this.aim();
  }

  close(): void {
    this.id = undefined;
    this.root.hidden = true;
    this.beside.replaceChildren();
  }

  /** Amíg Dani beszél, vagy nincs mit keresni, a sorok nem élnek. */
  choose(on: boolean): void {
    if (on === this.choosing) return;
    this.choosing = on;
    this.aim();
  }

  move(dx: number, dy: number): void {
    const { width, height } = this.root.getBoundingClientRect(), slow = this.magnified ? U.zoom : 1;
    this.at.x = Math.max(0, Math.min(1, this.at.x + dx / slow / width));
    this.at.y = Math.max(0, Math.min(1, this.at.y + dy / slow / height));
    this.aim();
  }

  /** A nagyítás a mutató körül nyílik, ezért a mutató alatt mindig ugyanaz marad. */
  zoom(on: boolean): void {
    if (on === this.magnified) return;
    this.magnified = on;
    this.page.style.scale = on ? String(U.zoom) : '1';
  }

  /** A mutató alatti sor vagy hely. */
  pick(): number | undefined { return this.aim(); }
  mark(row: number): void { this.bands.children[row]?.classList.add('solved'); }

  /** A fénykép hátlapja a könyv mellé kerül. */
  lay(photo: HTMLCanvasElement): void {
    const copy = document.createElement('canvas');
    copy.width = photo.width;
    copy.height = photo.height;
    copy.getContext('2d')!.drawImage(photo, 0, 0);
    this.beside.replaceChildren(copy);
  }

  private aim(): number | undefined {
    const { at, id, page, pointer } = this;
    if (!id) return undefined;
    const { areas } = LEDGER[id], i = areas.findIndex((a) => at.x > a.x && at.x < a.x + a.w && at.y >= a.y && at.y < a.y + a.h), over = this.choosing && i >= 0 ? i : undefined;
    page.style.transformOrigin = `${at.x * 100}% ${at.y * 100}%`;
    pointer.style.left = `${at.x * 100}%`;
    pointer.style.top = `${at.y * 100}%`;
    pointer.classList.toggle('hand', over !== undefined);
    for (let k = 0; k < areas.length; k++) this.bands.children[k]!.classList.toggle('hot', k === over);
    return over;
  }
}

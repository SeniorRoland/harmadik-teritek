import './styles.css';

/** Fekete kép az intróhoz és a fejezet végéhez. A felirat fölötte marad olvasható. */
export class Blackout {
  private readonly root = document.createElement('div');
  private readonly heading = document.createElement('h2');
  private level = 0;
  private white = 0;

  constructor() {
    this.root.className = 'blackout';
    this.heading.hidden = true;
    this.root.append(this.heading);
    document.querySelector('#ui')?.append(this.root);
    this.root.style.opacity = '0';
  }

  /** A fejezet címe a fekete képen. */
  setTitle(text: string | undefined): void {
    if (this.heading.hidden === (text === undefined)) return;
    this.heading.hidden = text === undefined;
    this.heading.textContent = text ?? '';
  }

  /** `white`: a fedésnek ekkora része fehér a fekete helyett. */
  set(level: number, white = 0): void {
    if (white !== this.white) { this.white = white; const part = level > 0 ? Math.min(1, white / level) : 0; this.root.style.backgroundColor = part > 0 ? `rgb(${255 * part} ${253 * part} ${246 * part})` : ''; }
    if (level === this.level) return;
    this.level = level;
    this.root.style.opacity = String(level);
  }
}

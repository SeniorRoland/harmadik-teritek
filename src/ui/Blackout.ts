import './styles.css';

/** Fekete kép az intróhoz és a fejezet végéhez. A felirat fölötte marad olvasható. */
export class Blackout {
  private readonly root = document.createElement('div');
  private readonly heading = document.createElement('h2');
  private level = 0;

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

  set(level: number): void {
    if (level === this.level) return;
    this.level = level;
    this.root.style.opacity = String(level);
  }
}

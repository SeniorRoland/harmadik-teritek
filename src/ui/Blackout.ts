import './styles.css';

/** Fekete kép az intróhoz. A felirat fölötte marad olvasható. */
export class Blackout {
  private readonly root = document.createElement('div');
  private level = 0;

  constructor() {
    this.root.className = 'blackout';
    document.querySelector('#ui')?.append(this.root);
    this.root.style.opacity = '0';
  }

  set(level: number): void {
    if (level === this.level) return;
    this.level = level;
    this.root.style.opacity = String(level);
  }
}

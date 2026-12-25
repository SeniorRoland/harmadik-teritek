/** Billentyűk (KeyboardEvent.code szerint) és egérzár. */
export class Input {
  readonly keys = new Set<string>();
  onLook: (dx: number, dy: number) => void = () => {};
  /** E vagy bal egérgomb, lenyomásonként egyszer. */
  onAction: () => void = () => {};
  onLockChange: (locked: boolean) => void = () => {};

  constructor(private readonly element: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.locked) return;
      if (e.code === 'Tab') e.preventDefault();
      this.keys.add(e.code);
      if (e.code === 'KeyE' && !e.repeat) this.onAction();
    });
    addEventListener('mousedown', (e) => { if (this.locked && e.button === 0) this.onAction(); });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    addEventListener('mousemove', (e) => { if (this.locked) this.onLook(e.movementX, e.movementY); });
    document.addEventListener('pointerlockchange', () => {
      this.keys.clear();
      this.onLockChange(this.locked);
    });
  }

  get locked(): boolean { return document.pointerLockElement === this.element; }

  /** Ellentétes billentyűpár −1 és 1 között. */
  axis(negative: string, positive: string): number {
    return Number(this.keys.has(positive)) - Number(this.keys.has(negative));
  }

  /** Csak felhasználói kattintásból hívd. Esc után a böngésző rövid ideig megtagadhatja. */
  async requestLock(): Promise<boolean> {
    try { await this.element.requestPointerLock(); return true; } catch { return false; }
  }
}

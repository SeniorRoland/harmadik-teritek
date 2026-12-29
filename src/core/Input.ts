/** Billentyűk (KeyboardEvent.code szerint), egérgomb (`Mouse0`, a jobb `Mouse2`), görgő és egérzár. */
export class Input {
  readonly keys = new Set<string>();
  onLook: (dx: number, dy: number) => void = () => {};
  /** Billentyű vagy bal egérgomb, lenyomásonként egyszer. */
  onPress: (code: string) => void = () => {};
  onWheel: (delta: number) => void = () => {};
  onLockChange: (locked: boolean) => void = () => {};

  constructor(private readonly element: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.locked) return;
      if (e.code === 'Tab') e.preventDefault();
      this.keys.add(e.code);
      if (!e.repeat) this.onPress(e.code);
    });
    addEventListener('mousedown', (e) => {
      if (!this.locked) return;
      if (e.button === 2) this.keys.add('Mouse2');
      if (e.button !== 0) return;
      this.keys.add('Mouse0');
      this.onPress('Mouse0');
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.keys.delete('Mouse0'); else if (e.button === 2) this.keys.delete('Mouse2'); });
    // A jobb gomb nagyít: a böngésző menüje közben nem kell.
    addEventListener('contextmenu', (e) => { if (this.locked) e.preventDefault(); });
    addEventListener('wheel', (e) => { if (this.locked) this.onWheel(e.deltaY); }, { passive: true });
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

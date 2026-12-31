/** Év, hónap, nap: „A nap, amikor hazajött.” */
export const BOX_CODE: readonly number[] = [8, 8, 0, 3, 1, 9];

/** Számtárcsák: hat a ládikán, négy Ottó kazettáján. A zár magától kattan, amint mind a helyén áll; hibás próbának nincs következménye. */
export class DialLock {
  readonly digits: number[];
  selected = 0;
  open: boolean;

  /** A jó számokkal kezdve nyitva van: így áll a mentésből folytatott játékban. */
  constructor(start: readonly number[], private readonly code: readonly number[] = BOX_CODE) { this.digits = [...start]; this.open = this.solved; }

  private get solved(): boolean { return this.digits.every((d, i) => d === this.code[i]); }

  /** Lép a következő vagy az előző tárcsára. Igaz, ha elmozdult. */
  move(by: number): boolean {
    const to = Math.max(0, Math.min(this.digits.length - 1, this.selected + by));
    if (this.open || to === this.selected) return false;
    this.selected = to;
    return true;
  }

  /** Forgat a kijelölt tárcsán. Igaz, ha elfordult. */
  turn(by: number): boolean {
    if (this.open || by === 0) return false;
    this.digits[this.selected] = (((this.digits[this.selected]! + by) % 10) + 10) % 10;
    this.open = this.solved;
    return true;
  }
}

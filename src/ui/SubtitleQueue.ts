import { SUBTITLE } from '../config';

/** A feliratok sorban, a hosszukhoz igazított ideig látszanak. */
export class SubtitleQueue {
  private readonly queue: string[] = [];
  private left = 0;

  get current(): string { return this.queue[0] ?? ''; }

  push(text: string): void {
    this.queue.push(text);
    if (this.queue.length === 1) this.left = this.timeOf(text);
  }

  update(dt: number): void {
    if (this.queue.length === 0 || (this.left -= dt) > 0) return;
    this.queue.shift();
    this.left = this.timeOf(this.current);
  }

  /** A mostani felirat azonnal eltűnik. */
  skip(): void { this.left = 0; this.update(0); }

  clear(): void { this.queue.length = 0; }

  private timeOf(text: string): number { return SUBTITLE.baseTime + text.length * SUBTITLE.perCharacter; }
}

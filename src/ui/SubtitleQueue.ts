import { SUBTITLE } from '../config';

/** Egy szöveg egymás után megjelenő feliratai. */
export const partsOf = (text: string): string[] => text.split('\n');
const timeOf = (text: string): number => SUBTITLE.baseTime + text.length * SUBTITLE.perCharacter;
/** Ennyi ideig tart egy szöveg összes felirata. */
export const readingTime = (text: string): number => partsOf(text).reduce((sum, part) => sum + timeOf(part), 0);

/** A feliratok sorban, a hosszukhoz igazított ideig látszanak. */
export class SubtitleQueue {
  private readonly queue: string[] = [];
  private left = 0;

  get current(): string { return this.queue[0] ?? ''; }

  push(text: string): void {
    this.queue.push(text);
    if (this.queue.length === 1) this.left = timeOf(text);
  }

  update(dt: number): void {
    if (this.queue.length === 0 || (this.left -= dt) > 0) return;
    this.queue.shift();
    this.left = timeOf(this.current);
  }

  /** A mostani felirat azonnal eltűnik. */
  skip(): void { this.left = 0; this.update(0); }

  /** A várakozó feliratok elmaradnak, a mostani végig látszik. */
  drop(): void { this.queue.length = Math.min(1, this.queue.length); }

  clear(): void { this.queue.length = 0; }
}

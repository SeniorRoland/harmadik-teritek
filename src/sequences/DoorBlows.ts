import { CHAPTER4, type Blow } from '../config';

const { jolt: J, blows: KINDS } = CHAPTER4.visit;

/** Ütések az ajtón, időzítve, és amennyire az ajtó közben megrándul. */
export class DoorBlows {
  private list: readonly Blow[] = [];
  private next = 0;
  private time = 0;
  private force = 0;
  private since = 0;
  /** Hány ütés érte eddig. */
  count = 0;

  /** Jön-e még ütés. */
  get busy(): boolean { return this.next < this.list.length; }
  /** A kilengés most, −1..1 körül: gyorsan rezeg, és lecseng. */
  get shake(): number { return this.force && this.force * Math.cos(this.since * J.frequency); }

  reset(): void { this.list = []; this.next = this.time = this.force = this.count = 0; }
  start(list: readonly Blow[]): void { this.list = list; this.next = this.time = 0; }

  update(dt: number, land: (blow: Blow) => void): void {
    this.since += dt;
    this.force = this.force < J.still ? 0 : this.force * Math.exp(-J.decay * dt);
    this.time += dt;
    for (; this.next < this.list.length && this.list[this.next]!.at <= this.time; this.next++) {
      const blow = this.list[this.next]!;
      this.force = Math.max(this.force, KINDS[blow.kind].kick * blow.force);
      this.since = 0;
      this.count++;
      land(blow);
    }
  }
}

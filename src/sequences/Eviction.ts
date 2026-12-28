import { EVICTION as E } from '../config';

export type EvictionEvent = 'out' | 'slam' | 'unlock';

/** Az alak utolérte Danit: a lámpa fénye elvakítja, aztán a ház előtt áll a hóban. Az ajtó egy idő után újra nyitható. */
export class Eviction {
  private time = -1;
  /** A fény és a sötét fedése, 0..1. Ha mindkettő fed, a fehér a szín világossága. */
  white = 0;
  black = 0;

  get active(): boolean { return this.time >= 0; }
  /** Dani még nem mozoghat. */
  get frozen(): boolean { return this.active && this.time < E.out + E.dark; }

  start(): void { this.time = 0; }
  cancel(): void { this.time = -1; this.white = this.black = 0; }

  /** `steady`: villódzás nélkül, fehér kép helyett sima elsötétülés. */
  update(dt: number, steady: boolean, event: (id: EvictionEvent) => void): void {
    if (!this.active) return;
    const before = this.time, now = this.time = before + dt, passed = (at: number) => before < at && now >= at;
    const rise = Math.min(1, now / E.white), dim = Math.min(1, Math.max(0, (now - E.white - E.hold) / E.fade)), back = Math.min(1, Math.max(0, (now - E.out - E.dark) / E.open));
    this.white = steady ? 0 : rise * (1 - dim);
    // A fehér feketébe megy át, közben a ház nem látszik.
    this.black = steady ? Math.min(1, now / (E.white + E.hold)) * (1 - back) : dim > 0 ? 1 - back : 0;
    if (passed(E.out)) event('out');
    if (passed(E.out + E.dark)) event('slam');
    if (passed(E.out + E.dark + E.locked)) { event('unlock'); this.time = -1; this.white = this.black = 0; }
  }
}

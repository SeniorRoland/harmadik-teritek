import { GROUND, MEASURE as M } from '../config';
import type { PrintKind } from '../story/chapter2/types';
import type { Print } from '../world/Footprints';

export type MeasurePhase = 'off' | 'lowering' | 'sliding' | 'reading' | 'comparing' | 'raising';
/** `measured`: a hossz leolvasható; `compared`: megjelent mellette a másik nyom; `done`: a játékos visszakapta az irányítást. */
export type MeasureEvent = 'measured' | 'compared' | 'done';
/** A most megmérhető nyomok. */
export type PrintOffers = Partial<Record<PrintKind, readonly Print[]>>;
export interface Found { kind: PrintKind; print: Print }

const smooth = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };

function closest(prints: readonly Print[], x: number, z: number, side?: number): { print: Print; distance: number } | undefined {
  let print: Print | undefined, distance = Infinity;
  for (const p of prints) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < distance && (side === undefined || p.side === side)) { distance = d; print = p; }
  }
  return print && { print, distance };
}

/** A hó nézett pontjánál lévő nyom. Csizmánál a legközelebbi bal láb, mert annak csorba a sarka; Dani saját nyoma csak akkor jön, ha csizma nincs ott. */
export function nearestPrint(offers: PrintOffers, x: number, z: number): Found | undefined {
  let best: { kind: PrintKind; distance: number } | undefined;
  for (const kind of ['old', 'marci'] as const) {
    const near = closest(offers[kind] ?? [], x, z);
    if (near && near.distance < Math.min(M.pick, best?.distance ?? Infinity)) best = { kind, distance: near.distance };
  }
  if (best) {
    const left = closest(offers[best.kind]!, x, z, -1);
    return left && { kind: best.kind, print: left.print };
  }
  const own = closest(offers.own ?? [], x, z);
  return own && own.distance < M.pick ? { kind: 'own', print: own.print } : undefined;
}

/** A nyommérés menete (SPEC-2, 5. fejezet). Csak számol: a kamerát a `Game`, a lécet a `Ruler` állítja a mezői szerint. */
export class PrintMeasure {
  phase: MeasurePhase = 'off';
  kind: PrintKind = 'old';
  print: Print | undefined;
  /** A léc nullája ennyire van a saroktól, az orr felé pozitív. */
  offset = 0;
  /** A kamera helye: 0 = a játékos szeme, 1 = a nyom fölött. */
  blend = 0;
  /** A másik nyom láthatósága. */
  ghost = 0;
  readonly camera = { x: 0, y: GROUND.level + M.camera.height, z: 0 };
  /** Egyenesen lefelé; a nyom orra a képen jobbra néz. */
  readonly pose = { yaw: 0, pitch: -Math.PI / 2 };
  private time = 0;
  private second = false;
  private told = false;
  private from = 0;

  get active(): boolean { return this.phase !== 'off'; }

  /** `second`: ez a második csizmanyom, utána jön az összevetés. */
  open(print: Print, kind: PrintKind, second: boolean): void {
    this.print = print;
    this.kind = kind;
    this.second = second;
    this.offset = M.start * print.side;
    this.camera.x = print.x;
    this.camera.z = print.z;
    this.pose.yaw = print.yaw + Math.PI / 2;
    this.blend = this.ghost = 0;
    this.told = false;
    this.enter('lowering');
  }

  /** A léc tolása a nyom mentén, méterben. */
  slide(by: number): void {
    if (this.phase !== 'sliding') return;
    const before = this.offset;
    this.offset = Math.max(-M.reach, Math.min(M.reach, before + by));
    // Gyors mozdulattal sem ugorja át a sarkot.
    if (Math.abs(this.offset) <= M.snap || this.offset * before < 0) {
      this.offset = Math.max(-M.snap, Math.min(M.snap, this.offset));
      this.from = this.offset;
      this.enter('reading');
    }
  }

  /** Félbehagyja. A megkezdett leolvasást végigvárja. */
  close(): void { if (this.phase === 'lowering' || this.phase === 'sliding') this.raise(); }

  /** Azonnali vége, bármelyik szakaszban. */
  cancel(): void {
    this.enter('off');
    this.blend = this.ghost = 0;
  }

  /** `talking`: látszik felirat; a leolvasás addig tart, amíg Dani végigmondja. */
  update(dt: number, talking: boolean): MeasureEvent | undefined {
    if (this.phase === 'off') return undefined;
    this.time += dt;
    const { time } = this;
    switch (this.phase) {
      case 'lowering':
        this.blend = smooth(time / M.lowerTime);
        if (time >= M.lowerTime) this.enter('sliding');
        return undefined;
      case 'sliding': return undefined;
      case 'reading':
        this.offset = time < M.settleTime ? this.from * (1 - time / M.settleTime) : 0;
        if (time < M.settleTime) return undefined;
        if (!this.told) { this.told = true; return 'measured'; }
        if (time < M.readTime || talking) return undefined;
        if (!this.second) { this.raise(); return undefined; }
        this.enter('comparing');
        return 'compared';
      case 'comparing':
        this.ghost = smooth(time / M.fadeTime);
        if (time >= M.fadeTime + M.compareTime && !talking) this.raise();
        return undefined;
      case 'raising':
        this.blend = this.from * (1 - smooth(time / M.lowerTime));
        this.ghost = Math.min(this.ghost, this.blend);
        if (time < M.lowerTime) return undefined;
        this.cancel();
        return 'done';
    }
  }

  private raise(): void { this.from = this.blend; this.enter('raising'); }
  private enter(phase: MeasurePhase): void { this.phase = phase; this.time = 0; }
}

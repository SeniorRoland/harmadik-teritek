import { QUALITY_PROBE } from '../config';

export type QualityLevel = 'low' | 'medium' | 'high';

export interface QualityPreset { ao: 'off' | 'half' | 'full'; shadowMapSize: number; maxPixelRatio: number }

export const QUALITY: Readonly<Record<QualityLevel, QualityPreset>> = {
  low: { ao: 'off', shadowMapSize: 1024, maxPixelRatio: 1 },
  medium: { ao: 'half', shadowMapSize: 2048, maxPixelRatio: 1.25 },
  high: { ao: 'full', shadowMapSize: 2048, maxPixelRatio: 1.5 },
};

/** Minőség a közepes szinten mért átlagos képkockaidőből. */
export const pickQuality = (frameMs: number): QualityLevel =>
  frameMs < QUALITY_PROBE.highBelow ? 'high' : frameMs > QUALITY_PROBE.lowAbove ? 'low' : 'medium';

/** Első indításkor rövid ideig méri a képkockákat, majd egyszer választ minőséget. */
export class QualityProbe {
  private elapsed = -QUALITY_PROBE.delay;
  private frames = 0;
  private done = false;

  constructor(private readonly onPick: (level: QualityLevel) => void) {}

  update(delta: number): void {
    if (this.done) return;
    if (this.elapsed >= 0) this.frames++;
    this.elapsed += delta;
    if (this.elapsed < QUALITY_PROBE.duration) return;
    this.done = true;
    this.onPick(pickQuality((this.elapsed / Math.max(1, this.frames)) * 1000));
  }
}

const KEY = 'harmadik-teritek:quality';
export function loadQuality(): QualityLevel | undefined {
  try {
    const saved = localStorage.getItem(KEY);
    return saved !== null && saved in QUALITY ? (saved as QualityLevel) : undefined;
  } catch { return undefined; }
}
export function saveQuality(level: QualityLevel): void {
  try { localStorage.setItem(KEY, level); } catch { /* tárhely nélkül minden indításkor mérünk */ }
}

import { FAMILY_PHOTO_ALIGN as F } from '../config';
import { alignScore, type AlignTarget } from './alignScore';

export type AlignPhase = 'off' | 'seeking' | 'snapping' | 'past' | 'returning';
/** `past`: megjelent a múlt; `done`: a játékos visszakapta az irányítást. */
export type AlignEvent = 'past' | 'done';
export interface View { x: number; z: number; yaw: number; pitch: number }

const rad = (deg: number) => (deg * Math.PI) / 180;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const t = clamp01(v); return t * t * (3 - 2 * t); };

/** Merre nézett a fényképezőgép, radiánban. */
export function familyPhotoPose(): { yaw: number; pitch: number } {
  const dx = F.target.x - F.camera.x, dy = F.target.y - F.camera.y, dz = F.target.z - F.camera.z;
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

/**
 * A fotóillesztés menete (SPEC 7.5). Csak számol: a kamerát, a képet és a jelenetet
 * a `Game` állítja a mezői szerint.
 */
export class PhotoAlign {
  phase: AlignPhase = 'off';
  /** Közelség, 0..1. A hang ebből szól. */
  score = 0;
  /** Életlenség, 0..1. */
  blur = 1;
  /** A kép átlátszatlansága a kamera előtt. */
  opacity = 0;
  /** A kamera helye: 0 = a játékos szeme, 1 = a fénykép nézőpontja. */
  blend = 0;
  private time = 0;
  private held = 0;
  /** Összes keresési idő: ha nem megy, enged a tűrés. */
  private searched = 0;
  private readonly target: AlignTarget = {
    position: F.camera, ...familyPhotoPose(), posTolerance: F.posTolerance, angleTolerance: rad(F.angleToleranceDeg),
  };

  get active(): boolean { return this.phase !== 'off'; }
  /** Keresés közben a játékos szabadon mozog, utána a jelenet viszi a kamerát. */
  get cinematic(): boolean { return this.active && this.phase !== 'seeking'; }
  get pastVisible(): boolean { return this.phase === 'past'; }

  open(): void {
    this.enter('seeking');
    this.held = 0;
    this.opacity = F.heldOpacity;
  }

  /** Visszateszi a képet. A megkezdett jelenet nem szakítható meg. */
  close(): boolean {
    if (this.phase !== 'seeking') return false;
    this.cancel();
    return true;
  }

  /** Azonnali vége, bármelyik szakaszban. */
  cancel(): void {
    this.enter('off');
    this.blend = this.opacity = this.score = 0;
    this.blur = 1;
  }

  update(dt: number, view: View): AlignEvent | undefined {
    if (this.phase === 'off') return undefined;
    this.time += dt;
    switch (this.phase) {
      case 'seeking': this.seek(dt, view); return undefined;
      case 'snapping': {
        const t = smooth(this.time / F.snapTime);
        this.blend = t;
        this.opacity = F.heldOpacity + (1 - F.heldOpacity) * t;
        if (this.time < F.snapTime) return undefined;
        this.enter('past');
        this.blend = this.opacity = 1;
        return 'past';
      }
      case 'past':
        // A kép áttűnik a térbe, majd a végén vissza, így a csere nem látszik.
        this.opacity = Math.max(1 - smooth(this.time / F.fadeTime), smooth((this.time - F.pastDuration + F.fadeTime) / F.fadeTime));
        if (this.time >= F.pastDuration) this.enter('returning');
        return undefined;
      case 'returning': {
        const t = smooth(this.time / F.snapTime);
        this.blend = 1 - t;
        this.opacity = 1 - t;
        if (this.time < F.snapTime) return undefined;
        this.cancel();
        return 'done';
      }
    }
  }

  private seek(dt: number, view: View): void {
    this.searched += dt;
    if (this.searched >= F.relaxedAfter) {
      this.target.posTolerance = F.relaxedPosTolerance;
      this.target.angleTolerance = rad(F.relaxedAngleToleranceDeg);
    }
    const { score, aligned } = alignScore(view, this.target);
    this.score = aligned ? 1 : score;
    this.blur = 1 - this.score;
    this.held = aligned ? this.held + dt : 0;
    if (this.held >= F.holdTime) this.enter('snapping');
  }

  private enter(phase: AlignPhase): void {
    this.phase = phase;
    this.time = 0;
  }
}

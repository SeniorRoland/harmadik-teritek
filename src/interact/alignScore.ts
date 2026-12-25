export interface AlignTarget {
  position: { x: number; z: number };
  /** Radián. */
  yaw: number; pitch: number;
  posTolerance: number;
  /** Radián. */
  angleTolerance: number;
}

/** Két szög legrövidebb eltérése, 0..PI. */
export function angleDelta(a: number, b: number): number {
  const turn = Math.PI * 2;
  const d = Math.abs(a - b) % turn;
  return d > Math.PI ? turn - d : d;
}

/** score: 1 = pontos egyezés, 0 = a tűrés ötszörösén vagy azon túl. */
export function alignScore(
  cam: { x: number; z: number; yaw: number; pitch: number }, t: AlignTarget,
): { score: number; aligned: boolean } {
  const pos = Math.hypot(cam.x - t.position.x, cam.z - t.position.z) / t.posTolerance;
  const ang = Math.max(angleDelta(cam.yaw, t.yaw), angleDelta(cam.pitch, t.pitch)) / t.angleTolerance;
  const worst = Math.max(pos, ang);
  return { score: Math.max(0, 1 - worst / 5), aligned: worst <= 1 };
}

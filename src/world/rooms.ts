import { ROOMS } from '../config';

export const OUTSIDE = 'outside';

/** A helyiség azonosítója, vagy `outside`. */
export function roomAt(x: number, z: number): string {
  for (const r of ROOMS) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return r.id;
  return OUTSIDE;
}

import { ATTIC, DOORS, HOUSE, ROOMS } from '../config';

export const OUTSIDE = 'outside';
/** A 3. fejezet eltolt helyen álló padlása. */
export const LOFT = 'attic';

/** A helyiség azonosítója, vagy `outside`. */
export function roomAt(x: number, z: number): string {
  for (const r of ROOMS) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return r.id;
  return x > ATTIC.x && x < ATTIC.x + HOUSE.width && z > 0 && z < HOUSE.depth ? LOFT : OUTSIDE;
}

/** Ajtónként a két oldalán lévő helyiség. */
export const DOOR_LINKS: readonly { id: string; a: string; b: string }[] = DOORS.map((d) => {
  const dx = d.wall === 'z' ? 0.5 : 0, dz = d.wall === 'x' ? 0.5 : 0;
  return { id: d.id, a: roomAt(d.x - dx, d.z - dz), b: roomAt(d.x + dx, d.z + dz) };
});

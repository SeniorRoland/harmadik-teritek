import { CELLAR, DOORS, HOUSE, ROOMS } from '../config';
import { below, inTunnel } from './cellarPlan';
import { atMine, mineRoom } from './mine/plan';

export const OUTSIDE = 'outside';
/** A 3. fejezet padlása, a födém fölött. */
export const LOFT = 'attic';
/** A 3. fejezet pincéje a lejáróval és a lépcsővel, illetve a kibontott falon túl a táró. */
export const CELLAR_ROOM = 'cellar', TUNNEL_ROOM = 'tunnel';
export const isUnderground = (room: string): boolean => room === CELLAR_ROOM || room === TUNNEL_ROOM;

/** A födém fölött van-e a pont: a padlás szintjén. */
export const aloft = (y: number): boolean => y > HOUSE.ceiling;

/** A pinceajtó falvastagsága a kamrához tartozik: aki lefelé átlép rajta, egy pillanatra sincs az udvaron. */
const onSill = (x: number, z: number): boolean => x > CELLAR.hut.x0 && x < CELLAR.hut.x1 && z <= 0 && z >= -HOUSE.outerWall / 2;

/** A helyiség azonosítója, vagy `outside`. Az `y` magasság dönti el, melyik szinten van. */
export function roomAt(x: number, z: number, y = 0): string {
  if (atMine(x)) return mineRoom(x, z, y) ?? OUTSIDE;
  if (aloft(y)) return x > 0 && x < HOUSE.width && z > 0 && z < HOUSE.depth ? LOFT : OUTSIDE;
  if (below(x, z, y)) return inTunnel(x, z, y) ? TUNNEL_ROOM : CELLAR_ROOM;
  for (const r of ROOMS) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return r.id;
  return onSill(x, z) ? 'pantry' : OUTSIDE;
}

/** Ajtónként a két oldalán lévő helyiség. */
export const DOOR_LINKS: readonly { id: string; a: string; b: string }[] = DOORS.map((d) => {
  const dx = d.wall === 'z' ? 0.5 : 0, dz = d.wall === 'x' ? 0.5 : 0;
  return { id: d.id, a: roomAt(d.x - dx, d.z - dz), b: roomAt(d.x + dx, d.z + dz) };
});

import { GARDEN, HOUSE, PLAYER, REFLECTION, ROOMS, WINDOWS, YARD, ZONES } from '../config';

export type Zone = 'house' | 'living' | 'livingWindow' | 'behindHouse' | 'gardenView';

const living = ROOMS.find((r) => r.id === 'living')!;
const livingWindow = WINDOWS.find((w) => w.id === 'living')!;
const OUT = HOUSE.outerWall / 2 + PLAYER.capsuleRadius;

const TESTS: Readonly<Record<Zone, (x: number, z: number) => boolean>> = {
  house: (x, z) => x > 0 && x < HOUSE.width && z > 0 && z < HOUSE.depth - OUT,
  living: (x, z) => x > living.x0 && x < living.x1 && z > living.z0 && z < living.z1,
  livingWindow: (x, z) => x < living.x1 && z > living.z0 && z < living.z1
    && Math.hypot(x - livingWindow.x, z - livingWindow.z) < REFLECTION.triggerDistance,
  behindHouse: (x, z) => x > 0 && x < HOUSE.width && z < -OUT && z > -OUT - ZONES.behindHouseDepth,
  // Az udvar, ahonnan a kert vége látszik: elég messze a lámpától, és nem a ház mögött.
  gardenView: (x, z) => x > YARD.bounds.x0 && x < YARD.bounds.x1 && z < YARD.gate.z && (z > HOUSE.depth + OUT || (x < -OUT && z > 0))
    && Math.hypot(x - GARDEN.at.x, z - GARDEN.at.z) >= GARDEN.clear,
};
const NAMES = Object.keys(TESTS) as Zone[];

/** Belépéskor és kilépéskor egyszer szól. */
export class ZoneTracker {
  private readonly inside = new Set<Zone>();
  /** Az első vizsgálat minden zónáról szól, arról is, amelyikben nincs benne a játékos. */
  private fresh = true;

  constructor(private readonly onChange: (zone: Zone, inside: boolean) => void) {}

  update(x: number, z: number): void {
    for (const zone of NAMES) {
      const now = TESTS[zone](x, z);
      if (now === this.inside.has(zone) && !this.fresh) continue;
      if (now) this.inside.add(zone); else this.inside.delete(zone);
      this.onChange(zone, now);
    }
    this.fresh = false;
  }

  /** Betöltés után: a zónák újra jelentkeznek. */
  reset(): void { this.inside.clear(); this.fresh = true; }
}

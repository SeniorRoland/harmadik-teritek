import { CHAPTER5 } from '../../config';

const { air, smoke } = CHAPTER5;

export interface Breath {
  /** A szem magassága a helyiség padlója fölött, és a füst alja ugyanonnan; `undefined`, ahol nincs füst. */
  eye: number;
  base: number | undefined;
  /** Vizes törölköző van a szája előtt. */
  towel: boolean;
  /** Telefonál, olvas vagy választ: a füst nem számít. */
  paused: boolean;
}

/** A füst alja a lépésben és a helyiségben, méterben a padlótól (SPEC-5 3.1). */
export const smokeBase = (beat: string, room: string): number | undefined => (smoke as Readonly<Record<string, Readonly<Record<string, number>>>>)[beat]?.[room];

/** A füstben van-e a szája: az számít, nem a szeme. */
export const choking = ({ eye, base }: Pick<Breath, 'eye' | 'base'>): boolean => base !== undefined && eye - air.mouth > base;

/** Mennyire fogyott el a levegője, 0..1; az 1-nél elájul. */
export function breathe(held: number, dt: number, now: Breath): number {
  if (now.paused) return held;
  return choking(now) ? Math.min(1, held + dt / (air.hold * (now.towel ? air.towel : 1))) : Math.max(0, held - dt / air.recover);
}

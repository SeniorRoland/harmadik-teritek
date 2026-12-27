import { STORY } from '../config';
import type { StoryBase } from './types';

/** Zónák, amelyekről tudni kell, hogy a játékos bennük van-e. */
export const ZONE_FLAGS: Readonly<Record<string, string>> = { living: 'inLiving', livingWindow: 'atWindow', gardenView: 'seesGarden' };

type Any = StoryBase<string, string>;

export const withFlag = <S extends Any>(state: S, flag: string, on: boolean): S => ({ ...state, flags: { ...state.flags, [flag]: on } });

/** A csak futás közben érvényes jelzők betöltés után tiszták; a zónák újra jelentkeznek. */
export const withoutPresence = <S extends Any>(s: S): S =>
  ({ ...s, clues: [...s.clues], flags: { ...s.flags, uiBlocking: false, outdoors: false, atWindow: false, inLiving: false, seesGarden: false } });

/** A ház elhagyása és a figyelt zónák. */
export function zoneChanged<S extends Any>(state: S, zone: string, inside: boolean): S {
  if (zone === 'house') return withFlag(state, 'outdoors', !inside);
  const flag = ZONE_FLAGS[zone];
  return flag ? withFlag(state, flag, inside) : state;
}

/** Eltelt idő; a türelmi idő visszafelé számol, de amíg Dani beszél, nem fogy el. */
export const passed = <S extends Any>(s: S, dt: number, talking = false): S =>
  ({ ...s, playSeconds: s.playSeconds + dt, beatSeconds: s.beatSeconds + dt, cooldown: Math.max(talking ? STORY.cooldownAfterTalk : 0, s.cooldown - dt) });

import { CHAPTER4 } from '../../../config';

const { signal: S, pumps: { knocks: K } } = CHAPTER4;

/** A csövön adott jelek a kompresszorház faláról (SPEC-4 7.): hány ütés, szünet, hány ütés. */
export const SIGNALS = { heard: [1], coming: [2, 2], alive: [3, 3], hurt: [3, 1], air: [5] } as const satisfies Readonly<Record<string, readonly number[]>>;
export type SignalId = keyof typeof SIGNALS;
export const SIGNAL_IDS = Object.keys(SIGNALS) as readonly SignalId[];
/** Amit Papa kopog. */
export const ALIVE: SignalId = 'alive';

/** Mikor szólal meg egy jel minden ütése, az elsőtől számítva. */
export function tapTimes(groups: readonly number[]): number[] {
  const times: number[] = [];
  let at = 0;
  for (const count of groups) { for (let i = 0; i < count; i++) { times.push(at); at += K.every; } at += K.pause; }
  return times;
}
/** Hányadik kopogás kezdődött el eddig a jelenet órája szerint. */
export const rounds = (seconds: number): number => (seconds < S.knock ? 0 : 1 + Math.floor((seconds - S.knock) / S.every));

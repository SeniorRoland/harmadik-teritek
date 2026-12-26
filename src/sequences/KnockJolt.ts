import { KNOCK_JOLT as J, KNOCK_TIMELINE as T } from '../config';

const SERIES = [[T.firstKnocks, T.firstKnockGain], [T.secondKnocks, T.secondKnockGain]] as const;

/** Mennyire rezeg a ház a koppanás-jelenet `t` másodpercében, 0..1. Minden ütésnél megugrik, majd lecseng. */
export function knockJolt(t: number): number {
  let jolt = 0;
  for (const [start, gain] of SERIES) {
    const hit = Math.min(T.knockCount - 1, Math.floor((t - start) / T.knockInterval));
    if (hit < 0) continue;
    const since = t - start - hit * T.knockInterval;
    jolt = Math.max(jolt, gain * Math.min(1, since / J.rise) * Math.exp(-J.decay * since));
  }
  return jolt < 0.002 ? 0 : jolt;
}

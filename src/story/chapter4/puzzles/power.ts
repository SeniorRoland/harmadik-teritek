/** SPEC-4 6.4: a lépcső melletti kapcsolótábla. Az `on` a kezdeti állás. */
export const SWITCHES = {
  yard: { label: 'Udvari lámpa', amps: 8, on: true }, heating: { label: 'Csőfűtés', amps: 5, on: true }, corridor: { label: 'Folyosó', amps: 3, on: false },
  charger: { label: 'Lámpatöltő', amps: 6, on: false }, machines: { label: 'Diszpécser, gépek', amps: 10, on: false }, upper: { label: 'Emeleti világítás', amps: 2, on: false },
} as const;
export type SwitchId = keyof typeof SWITCHES;
export const SWITCH_IDS = Object.keys(SWITCHES) as SwitchId[];
export type Switches = Record<SwitchId, boolean>;
/** Ennyit bír a főbiztosíték, amper. */
export const POWER_LIMIT = 16;

const each = (on: (id: SwitchId) => boolean): Switches => Object.fromEntries(SWITCH_IDS.map((id) => [id, on(id)])) as Switches;
export const freshSwitches = (): Switches => each((id) => SWITCHES[id].on);
export const loadOf = (s: Switches): number => SWITCH_IDS.reduce((sum, id) => sum + (s[id] ? SWITCHES[id].amps : 0), 0);

/** Egy kapcsoló átbillentése. Túlterheléskor és az emeleti lámpánál minden úgy marad, ahogy volt. */
export function turn(s: Switches, id: SwitchId): { switches: Switches; verdict: 'ok' | 'trip' | 'window' } {
  const next = { ...s, [id]: !s[id] };
  if (loadOf(next) > POWER_LIMIT) return { switches: s, verdict: 'trip' };
  return next.upper ? { switches: s, verdict: 'window' } : { switches: next, verdict: 'ok' };
}

/** Mentésből: hiányzó, sérült vagy lehetetlen állás helyett a kezdeti. */
export function parseSwitches(raw: unknown): Switches {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  if (!SWITCH_IDS.every((id) => typeof r[id] === 'boolean')) return freshSwitches();
  const s = each((id) => r[id] === true);
  return s.upper || loadOf(s) > POWER_LIMIT ? freshSwitches() : s;
}

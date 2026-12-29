import { CHAPTER4 as C } from '../../../config';

/** Egy rejtvény próbálkozásai (SPEC-4 6.1). A kész rejtvényt a nyoma jelzi, ezért itt csak az elakadás látszik. */
export interface Trial {
  /** A játékos már belekezdett. */
  begun: boolean;
  /** Eredménytelen idő az utolsó segítség óta, másodperc. */
  seconds: number;
  /** Rossz válaszok száma. */
  wrong: number;
  /** Hány segítség hangzott el. */
  helped: 0 | 1 | 2;
}

export const freshTrial = (): Trial => ({ begun: false, seconds: 0, wrong: 0, helped: 0 });

/** Mentésből: ami hiányzik vagy sérült, az elölről kezdődik. */
export function parseTrial(raw: unknown): Trial {
  const t = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<Record<keyof Trial, unknown>>, count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
  return { begun: t.begun === true, seconds: count(t.seconds), wrong: count(t.wrong), helped: t.helped === 1 || t.helped === 2 ? t.helped : 0 };
}

export const begun = (t: Trial): Trial => (t.begun ? t : { ...t, begun: true });
/** Rossz válasz: semmit nem zár ki, csak közelebb hozza a segítséget. */
export const missed = (t: Trial): Trial => ({ ...t, begun: true, wrong: t.wrong + 1 });

/** Telik az idő. A `help`: most jött el az első vagy a második segítség ideje. Amíg Dani beszél, vár vele. A második csak annak szól, aki már belekezdett. */
export function waited(t: Trial, dt: number, talking: boolean): { trial: Trial; help?: 1 | 2 } {
  const trial = { ...t, seconds: t.seconds + dt }, { first, wrong, second } = C.help;
  if (talking) return { trial };
  if (t.helped === 0 && (trial.seconds >= first || t.wrong >= wrong)) return { trial: { ...trial, seconds: 0, helped: 1 }, help: 1 };
  if (t.helped === 1 && t.begun && trial.seconds >= second) return { trial: { ...trial, seconds: 0, helped: 2 }, help: 2 };
  return { trial };
}

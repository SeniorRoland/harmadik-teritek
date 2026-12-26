import type { Line } from './types';

/** 8.1: a telefonhívás. A `call.op3` után a túloldalon leteszik. */
export const CALL: readonly Line[] = [
  { who: 'operator', textId: 'call.op1' },
  { who: 'dani', textId: 'call.dani1', pause: 0.4 },
  { who: 'operator', textId: 'call.op2', pause: 0.7 },
  { who: 'dani', textId: 'call.dani2', pause: 0.5 },
  { who: 'operator', textId: 'call.op3', pause: 0.4 },
];
export const CALL_END: readonly Line[] = [{ who: 'dani', textId: 'call.end', pause: 2.2 }];

/** 8.2: Marci bácsi az ajtóban. */
export const GREETING: readonly Line[] = [
  { who: 'man', textId: 'marci.face' },
  { who: 'dani', textId: 'marci.dani1', pause: 0.9 },
  { who: 'man', textId: 'marci.name', pause: 0.5 },
  { who: 'marci', textId: 'marci.tea', pause: 0.3 },
  { who: 'dani', textId: 'marci.dani2', pause: 0.3 },
  { who: 'marci', textId: 'marci.search', pause: 0.6 },
];

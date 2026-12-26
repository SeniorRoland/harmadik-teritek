import type { Line } from './types';

/** 8.1: a telefonhívás. A `call.9` közben megszakad a vonal. */
export const CALL: readonly Line[] = [
  { who: 'operator', textId: 'call.1' },
  { who: 'dani', textId: 'call.2', pause: 0.4 },
  { who: 'operator', textId: 'call.3', pause: 0.7 },
  { who: 'dani', textId: 'call.4', pause: 0.5 },
  { who: 'operator', textId: 'call.5', pause: 0.9 },
  { who: 'operator', textId: 'call.6' },
  { who: 'dani', textId: 'call.7', pause: 0.5 },
  { who: 'operator', textId: 'call.8', pause: 0.4 },
  { who: 'operator', textId: 'call.9' },
];
export const CALL_END: readonly Line[] = [
  { who: 'dani', textId: 'call.cut', pause: 2.2, thought: true },
  { who: 'dani', textId: 'call.silent', pause: 0.6, thought: true },
];

/** 8.2: Marci bácsi az ajtóban. */
export const GREETING: readonly Line[] = [
  { who: 'man', textId: 'marci.hello.1' },
  { who: 'dani', textId: 'marci.hello.2', pause: 0.9 },
  { who: 'man', textId: 'marci.hello.3', pause: 0.5 },
  { who: 'man', textId: 'marci.hello.4' },
  { who: 'dani', textId: 'marci.hello.5', pause: 0.3 },
  { who: 'marci', textId: 'marci.hello.6', pause: 0.4 },
  { who: 'marci', textId: 'marci.hello.7' },
  { who: 'dani', textId: 'marci.hello.8', pause: 0.3 },
  { who: 'dani', textId: 'marci.hello.9' },
  { who: 'marci', textId: 'marci.hello.10', pause: 0.6 },
  { who: 'marci', textId: 'marci.hello.11' },
];

/** 8.3: amit Marci bácsi a fáskamránál és a kútnál mond, miután Dani megnézte a helyet. */
export const SEARCH = {
  shed: [{ who: 'marci', textId: 'search.marci1', pause: 0.8 }, { who: 'marci', textId: 'search.marci2', pause: 0.5 }],
  well: [{ who: 'marci', textId: 'search.marci3', pause: 1 }, { who: 'dani', textId: 'search.dani', pause: 0.6, thought: true }],
} as const satisfies Record<string, readonly Line[]>;

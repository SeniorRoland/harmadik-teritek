import type { DiaryRemark } from './types';

/** Egy bejegyzés: a dátum és a szövege. A `shake`: mennyire bizonytalan az írás, 0..1. */
export interface DiaryEntry { date: string; textId?: string; shake: number }
/** Egy oldalpár. A `remark` és a `clue` akkor jön, ha Dani egy ideje nézi. */
export interface DiarySpread {
  left: readonly DiaryEntry[]; right: readonly DiaryEntry[];
  /** Cím nélküli sor a borító belső oldalán. */
  coverId?: string;
  remark?: DiaryRemark; clue?: 'diary' | 'confession';
  /** Itt van a szalag. */
  ribbon?: true;
}

const FIRST = 1987, LAST = 2025, SPECIAL = new Set([1987, 1988, 1994, 2023]);
/** Ennyi rövid bejegyzés fér egy oldalra. */
const PER_PAGE = 6;

const years: DiaryEntry[] = Array.from({ length: LAST - FIRST + 1 }, (_, i) => {
  const year = FIRST + i;
  return { date: `${year}`, textId: SPECIAL.has(year) ? `diary.${year}` : 'diary.year', shake: i / (LAST - FIRST) };
});
const late = (date: string, textId?: string): DiaryEntry => ({ date: `2026. ${date}`, ...(textId && { textId }), shake: 1 });

function spreads(): DiarySpread[] {
  const pages: DiaryEntry[][] = [];
  for (let i = 0; i < years.length; i += PER_PAGE) pages.push(years.slice(i, i + PER_PAGE));
  const out: DiarySpread[] = [{ left: [], right: pages[0]!, coverId: 'diary.cover' }];
  for (let i = 1; i < pages.length; i += 2) {
    const left = pages[i]!, right = pages[i + 1] ?? [], has = (date: string) => [...left, ...right].some((e) => e.date === date);
    out.push({ left, right, ...(has('2023') ? { remark: 'dani' as const } : { remark: 'silence' as const }) });
  }
  out.push({
    left: [late('X. 19.', 'diary.oct19'), late('X. 20.', 'diary.oct20'), late('XI. 2.', 'diary.nov2')],
    right: [late('XII. 11.', 'diary.dec11'), late('XII. 20.', 'diary.dec20'), late('XII. 24.')], clue: 'diary', ribbon: true,
  });
  // Az egyetlen régi bejegyzés, a füzet végén; frissen írta, remegő kézzel.
  out.push({ left: [], right: [{ date: '1986. XII. 24.', textId: 'diary.last', shake: 1 }], clue: 'confession' });
  return out;
}

export const DIARY: readonly DiarySpread[] = spreads();
/** Itt nyílik ki. */
export const RIBBON = DIARY.findIndex((s) => s.ribbon);

import type { DiaryRemark } from './types';

/** Amit Dani egy bejegyzésről mond: nyom vagy megjegyzés. */
export type DiarySaying = DiaryRemark | 'diary' | 'confession';
/** Egy bejegyzés: a dátum és a szövege. A `shake`: mennyire bizonytalan az írás, 0..1. A `says` akkor hangzik el, ha a játékos kiválasztja. */
export interface DiaryEntry { date: string; textId?: string; shake: number; says?: DiarySaying }
/** Egy oldalpár. */
export interface DiarySpread {
  left: readonly DiaryEntry[]; right: readonly DiaryEntry[];
  /** Cím nélküli sor a borító belső oldalán. */
  coverId?: string;
  /** Itt van a szalag. */
  ribbon?: true;
}

const FIRST = 1987, LAST = 2025, SPECIAL = new Set([1987, 1988, 1994, 2023]);
/** A bejegyzések, amelyekről Daninak van mondanivalója. */
const SAYS: Readonly<Record<string, DiarySaying>> = {
  'diary.1987': 'silence', 'diary.1988': 'silence', 'diary.1994': 'silence', 'diary.2023': 'dani',
  'diary.oct19': 'diary', 'diary.oct20': 'diary', 'diary.nov2': 'diary', 'diary.dec11': 'diary', 'diary.last': 'confession',
};
const entry = (date: string, shake: number, textId?: string): DiaryEntry => ({ date, shake, ...(textId && { textId, ...(SAYS[textId] && { says: SAYS[textId] }) }) });
/** Ennyi rövid bejegyzés fér egy oldalra. */
const PER_PAGE = 6;

const years: DiaryEntry[] = Array.from({ length: LAST - FIRST + 1 }, (_, i) => {
  const year = FIRST + i;
  return entry(`${year}`, i / (LAST - FIRST), SPECIAL.has(year) ? `diary.${year}` : 'diary.year');
});
const late = (date: string, textId?: string): DiaryEntry => entry(`2026. ${date}`, 1, textId);

function spreads(): DiarySpread[] {
  const pages: DiaryEntry[][] = [];
  for (let i = 0; i < years.length; i += PER_PAGE) pages.push(years.slice(i, i + PER_PAGE));
  const out: DiarySpread[] = [{ left: [], right: pages[0]!, coverId: 'diary.cover' }];
  for (let i = 1; i < pages.length; i += 2) out.push({ left: pages[i]!, right: pages[i + 1] ?? [] });
  out.push({
    left: [late('X. 19.', 'diary.oct19'), late('X. 20.', 'diary.oct20'), late('XI. 2.', 'diary.nov2')],
    right: [late('XII. 11.', 'diary.dec11'), late('XII. 20.', 'diary.dec20'), late('XII. 24.')], ribbon: true,
  });
  // Az egyetlen régi bejegyzés, a füzet végén; frissen írta, remegő kézzel.
  out.push({ left: [], right: [entry('1986. XII. 24.', 1, 'diary.last')] });
  return out;
}

export const DIARY: readonly DiarySpread[] = spreads();
/** Itt nyílik ki. */
export const RIBBON = DIARY.findIndex((s) => s.ribbon);

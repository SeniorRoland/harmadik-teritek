/** Egy sor a lámpakiadó könyvben: a lámpa száma, mikor vitték el, és mikor hozták vissza. */
export interface LampRow { lamp: number; out: string; back: string; /** Utólag, más kézzel írták be. */ forged?: true }

/** SPEC-4 6.2: az 1986. december 24-i oldal. Csak számok és időpontok; a hamis sor az utolsó, mert a lap alján volt még hely. */
export const LAMP_ROWS: readonly LampRow[] = [
  { lamp: 304, out: '13:41', back: '17:35' }, { lamp: 327, out: '13:42', back: '17:36' }, { lamp: 311, out: '13:44', back: '17:51' }, { lamp: 307, out: '13:47', back: '18:17' },
  { lamp: 318, out: '13:47', back: '18:20' }, { lamp: 301, out: '13:51', back: '19:37' }, { lamp: 325, out: '13:52', back: '21:47' }, { lamp: 317, out: '13:57', back: '22:10', forged: true },
];
export const LAMP_BOOK_DATE = '1986. XII. 24.';

export const isForged = (row: number): boolean => LAMP_ROWS[row]?.forged === true;

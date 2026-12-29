import { CHAPTER4 as C } from '../../../config';

/** Egy sor a diszpécser eseménynaplójában. */
export interface LogRow { time: string; text: string; /** A számláló állása, ha beírták és olvasható. */ counter?: number; /** Kávéfolt takarja a számlálót. */ stain?: true }
/** SPEC-4 6.5: a szövegek a specifikációból valók. */
export const LOG_ROWS: readonly LogRow[] = [
  { time: '17:00', text: 'Szalagcsere, tartalék gép', counter: 300 }, { time: '17:41', text: 'Robbanás, keleti mező', counter: 341 }, { time: '18:52', text: 'Nyugati mező jelentése', stain: true },
  { time: '19:10', text: 'Igazgatói utasítás K. A. aknásznak' }, { time: '21:32', text: 'K. A. aknász jelentése' },
];
/** A számláló percenként egyet lép; öt órakor háromszázon állt. */
export const counterAt = (time: string): number => { const [h, m] = time.split(':').map(Number); return LOG_ROWS[0]!.counter! + (h! - 17) * 60 + m!; };

export type TapeSpeaker = 'dispatcher' | 'otto' | 'antal';
export type TapePartId = '1741' | '1852' | '1910' | '2132';
export interface TapePart { id: TapePartId; time: string; at: number; required: boolean; lines: readonly { who: TapeSpeaker; textId: string }[] }
const part = (id: TapePartId, time: string, required: boolean, ...who: TapeSpeaker[]): TapePart => ({ id, time, at: counterAt(time), required, lines: who.map((w, i) => ({ who: w, textId: `tape.${id}.${i + 1}` })) });
export const TAPE_PARTS: readonly TapePart[] = [
  part('1741', '17:41', false, 'dispatcher'), part('1852', '18:52', true, 'dispatcher', 'otto', 'dispatcher'),
  part('1910', '19:10', true, 'otto', 'antal', 'otto', 'antal'), part('2132', '21:32', true, 'antal', 'otto', 'antal', 'otto'),
];
export const REQUIRED_PARTS: readonly TapePartId[] = TAPE_PARTS.filter((p) => p.required).map((p) => p.id);

export const partOf = (id: TapePartId): TapePart => TAPE_PARTS.find((p) => p.id === id)!;

/** Mi hallatszik a számláló állásánál: egy rész, ha ott áll; foszlány, ha közel van hozzá; máskülönben zúgás. */
export function listen(at: number): { part?: TapePartId; near: boolean } {
  const { snap, near } = C.tape, gap = (p: TapePart) => Math.abs(p.at - at), closest = TAPE_PARTS.reduce((a, b) => (gap(b) < gap(a) ? b : a));
  return { ...(gap(closest) <= snap ? { part: closest.id } : {}), near: gap(closest) <= near };
}

export const parseHeard = (raw: unknown): TapePartId[] => (Array.isArray(raw) ? TAPE_PARTS.map((p) => p.id).filter((id) => raw.includes(id)) : []);
export const parseCounter = (raw: unknown): number => (typeof raw === 'number' && raw >= C.tape.from && raw <= C.tape.to ? raw : C.tape.start);

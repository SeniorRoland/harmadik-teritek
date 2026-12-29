/** SPEC-4 5. és 6.3: a felvételi folyosó táblája a 301–330-as számoké. */
export const TAGS = { from: 301, columns: 6, rows: 5, /** Üres kampó, szalag nélkül, lefestett névvel. */ missing: 317, /** A halottak kampója. */ ribbons: [309, 322] as readonly number[] } as const;

/** A három ismert név. A többi névtábla írása elkopott. */
export const TAG_NAMES: Readonly<Record<number, string>> = { 309: 'BODÓ LAJOS', 317: 'VASS IMRE', 322: 'HEGEDŰS PÁL' };

export type TagVerdict = 'found' | 'ribbon' | 'present';
export const judgeTag = (number: number): TagVerdict => (number === TAGS.missing ? 'found' : TAGS.ribbons.includes(number) ? 'ribbon' : 'present');

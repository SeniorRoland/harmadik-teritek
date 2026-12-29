/** SPEC-4 6.6: a falitérkép három mentőkamrája. */
export const CHAMBERS = ['first', 'second', 'third'] as const;
export type ChamberId = (typeof CHAMBERS)[number];
/** Oda vezet a cső a ház alól, és a gát előtt van. */
export const judgeChamber = (id: ChamberId): boolean => id === 'third';

/** SPEC-4 6.8: 18:52, amikor Ottó megtudta, hogy a nyugati mező üres. */
export const CASSETTE_CODE: readonly number[] = [1, 8, 5, 2];
export const CASSETTE_START: readonly number[] = [0, 0, 0, 0];

/** A szalag másik két időpontja: ezekre Dani megmondja, miért nem az. */
const TOLD = ['1910', '2132'] as const;
export type ToldCode = (typeof TOLD)[number];
export const toldCode = (digits: readonly number[]): ToldCode | undefined => TOLD.find((t) => t === digits.join(''));

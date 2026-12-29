/** SPEC-4 6.7: tudta-e Papa, hogy a nyugati mező üres? Nincs rossz válasz. */
export const THEORIES = ['knew', 'tricked', 'open'] as const;
export type TheoryId = (typeof THEORIES)[number];
export const theoryOf = (flags: Readonly<Record<string, boolean>>): TheoryId | undefined => THEORIES.find((t) => flags[`theory.${t}`]);

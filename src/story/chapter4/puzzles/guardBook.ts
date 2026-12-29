/** Marci bácsi őrkönyve szentestéről: óránként egy kör. Négy és hét között üres, a tízórai kört előre beírta. */
export const GUARD_BOOK_DATE = '2026. XII. 24.';
export const GUARD_ROUNDS: readonly { hour: string; done: boolean }[] = Array.from({ length: 9 }, (_, i) => ({ hour: `${14 + i}:00`, done: !(i >= 2 && i <= 4) && i !== 7 }));

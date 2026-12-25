/** A SPEC 12 öt fő nézete: x, z, vízszintes és függőleges irány. */
export const VIEWS = {
  kapu: [6, 28.5, 0, 0], etkezo: [4.3, 8.3, 0.75, -0.15], konyha: [5.6, 3.4, -0.7, -0.1], kamra: [4.5, 2.4, 0.8, 0], ablak: [2.5, 7, Math.PI, 0],
} as const;
/** SPEC 9.4 */
export const BUDGET = { calls: 400, triangles: 1_000_000, frameMs: 20, totalMb: 90, firstPlayMb: 45 } as const;

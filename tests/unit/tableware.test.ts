import { expect, it } from 'vitest';
import { MODELS, type ModelId } from '../../src/core/assetManifest';
import type { Box } from '../../src/world/layout';
import { propBoxes } from '../../src/world/propLayout';

const boxes = (id: string) => propBoxes().filter((p) => p.model === id).map((p) => p.box);
const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;

it('a listában szereplő darabszám egyezik a lerakottal', () => {
  // Dani mellszobra a záró jelenetben (M6) kerül elő.
  for (const id of (Object.keys(MODELS) as ModelId[]).filter((m) => m !== 'daniBust')) expect(boxes(id), id).toHaveLength(MODELS[id].count);
});

it('mindhárom teríték tányérból, pohárból és evőeszközből áll, az asztalon, átfedés nélkül', () => {
  const [table] = boxes('diningTable');
  const pieces = ['plate', 'glassCup', 'cutlery', 'pot'].flatMap(boxes);
  expect(pieces).toHaveLength(10);
  for (const b of pieces) {
    expect(b.y0).toBeCloseTo(table!.y1);
    expect(b.x0 >= table!.x0 && b.x1 <= table!.x1 && b.z0 >= table!.z0 && b.z1 <= table!.z1).toBe(true);
  }
  pieces.forEach((a, i) => pieces.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
});

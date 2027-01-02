import { expect, it } from 'vitest';
import { DOORS, SWITCHES, WINDOWS } from '../../src/config';
import { hasFrontModel } from '../../src/world/openings';
import { MODELS, type ModelId, OPENING_IDS } from '../../src/core/assetManifest';
import { LOFT_MODELS } from '../../src/world/atticLayout';
import type { Box } from '../../src/world/layout';
import { past1994Boxes, propBoxes, tableclothBoxes } from '../../src/world/propLayout';

const boxes = (id: string) => propBoxes().filter((p) => p.model === id).map((p) => p.box);
const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;

/** A bányaüzem tárgyai a 4. fejezettel, az M20-tól kerülnek a helyükre. */
const MINE: readonly ModelId[] = ['tapeRecorder', 'mineCart', 'deskOffice', 'officeChair', 'mineDoor'];

it('a listában szereplő darabszám egyezik a lerakottal', () => {
  // Dani mellszobra a záró jelenetben (M6) kerül elő. Marci bácsi, Gábor, az álarcos alak és a hókotró mozog, nem lerakott tárgy. A padlás modelljeit az `ATTIC.models` teszi le, egyenként.
  for (const id of (Object.keys(MODELS) as ModelId[]).filter((m) => m !== 'daniBust' && m !== 'daniBody' && m !== 'antalBust' && m !== 'lightSwitch' && m !== 'lamp' && m !== 'wallLamp' && m !== 'marci' && m !== 'masked' && m !== 'gabor' && m !== 'snowPlow' && !MINE.includes(m) && !(LOFT_MODELS as readonly ModelId[]).includes(m) && !(OPENING_IDS as readonly ModelId[]).includes(m))) {
    expect(boxes(id), id).toHaveLength(MODELS[id].count);
  }
  const outer = DOORS.filter(hasFrontModel).length;
  expect(MODELS.lightSwitch.count).toBe(SWITCHES.length);
  expect([MODELS.interiorDoor.count, MODELS.frontDoor.count, MODELS.window.count]).toEqual([DOORS.length - outer, outer, WINDOWS.length]);
});

it('mindhárom teríték tányérból, pohárból és evőeszközből áll, az asztalon, átfedés nélkül', () => {
  const [table] = boxes('diningTable');
  const pieces = ['plate', 'glassCup', 'cutlery', 'pot'].flatMap(boxes);
  expect(pieces).toHaveLength(10);
  for (const b of pieces) {
    expect(b.y0).toBeCloseTo(table!.y1, 1);
    expect(b.x0 >= table!.x0 && b.x1 <= table!.x1 && b.z0 >= table!.z0 && b.z1 <= table!.z1).toBe(true);
  }
  pieces.forEach((a, i) => pieces.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
});

it('a teríték a terítőn áll, nem lóg bele és nem lebeg, 1994-ben sem', () => {
  const cloth = tableclothBoxes()[0]!.y1;
  const past = past1994Boxes().pieces.filter((p) => p.model !== 'diningChair').map((p) => p.box);
  for (const b of [...['plate', 'glassCup', 'cutlery', 'pot'].flatMap(boxes), ...past]) {
    expect(b.y0).toBeGreaterThan(cloth);
    expect(b.y0 - cloth).toBeLessThan(0.001);
  }
});

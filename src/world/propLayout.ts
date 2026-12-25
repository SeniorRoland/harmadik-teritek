import { DOOR, DOORS, HOUSE, INTERACT, PAST_1994, PLACEMENTS, SMALL_PROPS, TABLE_SETTING, YARD } from '../config';
import { type ModelId, MODELS } from '../core/assetManifest';
import type { ClueId } from '../story/types';
import type { Box } from './layout';

type Size = readonly [number, number, number];
interface Place { x: number; y: number; z: number }

export interface PropBox { model: ModelId; box: Box; solid: boolean }

/** Ezek az 1994-es jelenetben nincsenek ott, vagy máshogy állnak. */
const TODAY_ONLY: readonly ModelId[] = ['diningChair', 'plate', 'glassCup', 'cutlery', 'pot'];
export const isTodayOnly = (p: PropBox): boolean => TODAY_ONLY.includes(p.model);

/** A hely a doboz aljának közepe. */
const standing = (p: Place, [w, h, d]: Size): Box =>
  ({ x0: p.x - w / 2, x1: p.x + w / 2, y0: p.y, y1: p.y + h, z0: p.z - d / 2, z1: p.z + d / 2 });
/** A hely a doboz közepe. */
const centered = (p: Place, size: Size): Box => standing({ ...p, y: p.y - size[1] / 2 }, size);
/** Negyed fordulat Y körül. */
const turned = ([w, h, d]: Size): Size => [d, h, w];
/** Háttal lefelé, nyugatra dőlve. */
const lying = ([w, h, d]: Size): Size => [h, d, w];

/** Tányér, pohár és evőeszköz egy helyre. A `dx`, `dz` irányba néz, aki ott ül. */
function settingBoxes(p: Place, dx: number, dz: number): PropBox[] {
  const at = ({ right, forward }: { right: number; forward: number }): Place =>
    ({ x: p.x + dx * forward - dz * right, y: p.y, z: p.z + dz * forward + dx * right });
  const cutlery = MODELS.cutlery.size;
  return [
    { model: 'plate', box: standing(p, MODELS.plate.size), solid: false },
    { model: 'glassCup', box: standing(at(TABLE_SETTING.glass), MODELS.glassCup.size), solid: false },
    { model: 'cutlery', box: standing(at(TABLE_SETTING.cutlery), dx === 0 ? cutlery : turned(cutlery)), solid: false },
  ];
}
const thirdSetting = (): PropBox[] => settingBoxes(PLACEMENTS.settingThird, 0, -1);

/** A dobozokat együtt befoglaló doboz. */
const around = (all: readonly Box[]): Box => ({
  x0: Math.min(...all.map((b) => b.x0)), x1: Math.max(...all.map((b) => b.x1)),
  y0: Math.min(...all.map((b) => b.y0)), y1: Math.max(...all.map((b) => b.y1)),
  z0: Math.min(...all.map((b) => b.z0)), z1: Math.max(...all.map((b) => b.z1)),
});

/** Az összes modell helyettesítő doboza. A falra szerelt és az asztalon álló tárgyaknak nem lehet nekimenni. */
export function propBoxes(): PropBox[] {
  const P = PLACEMENTS;
  const prop = (model: ModelId, box: Box, solid = true): PropBox => ({ model, box, solid });
  const size = (id: ModelId): Size => MODELS[id].size;
  return [
    prop('diningTable', standing(P.table, size('diningTable'))),
    prop('diningChair', standing(P.chairDani, size('diningChair'))),
    prop('diningChair', standing(P.chairThird, size('diningChair'))),
    prop('diningChair', standing(P.chairAntal, lying(size('diningChair')))),
    ...settingBoxes(P.settingDani, 0, 1), ...thirdSetting(), ...settingBoxes(P.settingAntal, 1, 0),
    prop('pot', standing(P.pot, size('pot')), false),
    prop('fireplace', standing(P.fireplace, size('fireplace'))),
    prop('firewood', standing(P.firewood, size('firewood'))),
    prop('armchair', standing(P.armchair, size('armchair'))),
    prop('dresser', standing(P.dresser, turned(size('dresser')))),
    prop('radio', standing(P.radio, turned(size('radio'))), false),
    prop('wallClock', standing(P.wallClock, size('wallClock')), false),
    prop('kitchenCabinet', standing(P.cabinetEast, size('kitchenCabinet'))),
    prop('kitchenCabinet', standing(P.cabinetWest, size('kitchenCabinet'))),
    prop('stove', standing(P.stove, size('stove'))),
    prop('pantryShelf', standing(P.pantryShelf, turned(size('pantryShelf')))),
    prop('bed', standing(P.bed, size('bed'))),
    prop('coatRack', centered(P.coatRack, size('coatRack')), false),
  ];
}

export interface Past1994 {
  chairs: Box[]; familySettings: Box[]; emptySetting: Box; tree: Box;
  /** A nappali ajtaja a képen csukva van, akárhogy áll most. */
  door: Box;
}

/** Az 1994-es jelenet elrendezése. */
export function past1994Boxes(): Past1994 {
  const { settings, chairs, tree } = PAST_1994;
  const plate = MODELS.plate.size, chair = MODELS.diningChair.size;
  const door = DOORS.find((d) => d.id === 'hall-living')!;
  return {
    chairs: [
      standing(PLACEMENTS.chairDani, chair), standing(chairs.empty, chair),
      standing(chairs.west, turned(chair)), standing(chairs.east, turned(chair)),
    ],
    familySettings: [standing(settings.north, plate), standing(settings.west, plate), standing(settings.east, plate)],
    emptySetting: standing(PLACEMENTS.settingThird, plate),
    tree: standing({ x: tree.x, y: 0, z: tree.z }, [tree.radius * 2, tree.height, tree.radius * 2]),
    door: standing({ x: door.x, y: 0, z: door.z }, [DOOR.thickness, door.height, door.width]),
  };
}

/** Saját geometriájú tárgyak. A fénykép képpel lefelé fekszik, a családi kép és a kulcsszög a keleti falon van. */
export const photoBox = (): Box => {
  const [w, h, t] = SMALL_PROPS.photo;
  return centered(PLACEMENTS.photo, [w, t, h]);
};
export const familyPhotoBox = (): Box => centered(PLACEMENTS.familyPhoto, turned(SMALL_PROPS.familyPhoto));
export const cellarHookBox = (): Box => centered(PLACEMENTS.cellarHook, turned(SMALL_PROPS.cellarHook));

/** Az érkező lábnyomok a kaputól a bejáratig, bal–jobb váltással. Ideiglenes lapkák, a véglegesek az M5-ben jönnek. */
export function footprintBoxes(): Box[] {
  const out: Box[] = [];
  const last = HOUSE.depth + HOUSE.outerWall;
  for (let z = YARD.gate.z, side = 1; z > last; z -= YARD.footprintStride, side = -side) {
    out.push(standing({ x: YARD.gate.x + side * YARD.footprintSpread, y: 0, z }, YARD.footprintSize));
  }
  return out;
}

/** Láthatatlan célfelületek: a tárgynál kicsit nagyobbak, és minden irányban legalább 12 cm-esek. */
export function clueTargets(): { clue: ClueId; box: Box }[] {
  const props = propBoxes();
  const at = (p: Place) => {
    const found = props.find(({ box: b }) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y >= b.y0 && p.y < b.y1);
    if (!found) throw new Error('Nincs tárgy a megadott helyen.');
    return found.box;
  };
  const prints = footprintBoxes();
  const path: Box = {
    x0: YARD.gate.x - YARD.footprintPathWidth / 2, x1: YARD.gate.x + YARD.footprintPathWidth / 2, y0: 0, y1: 0,
    z0: prints.at(-1)!.z0, z1: prints[0]!.z1,
  };
  const targets: { clue: ClueId; box: Box }[] = [
    { clue: 'footprints', box: path },
    { clue: 'table', box: at(PLACEMENTS.table) }, { clue: 'table', box: at(PLACEMENTS.pot) },
    { clue: 'thirdPlate', box: around(thirdSetting().map((p) => p.box)) },
    { clue: 'chair', box: at(PLACEMENTS.chairAntal) },
    { clue: 'coat', box: at(PLACEMENTS.coatRack) },
    { clue: 'photo', box: photoBox() },
    { clue: 'familyPhoto', box: familyPhotoBox() },
    { clue: 'cellarHook', box: cellarHookBox() },
  ];
  return targets.map(({ clue, box: b }) => {
    const grow = (a0: number, a1: number): [number, number] => {
      const half = Math.max(a1 - a0 + INTERACT.targetMargin * 2, INTERACT.minTargetSize) / 2, mid = (a0 + a1) / 2;
      return [mid - half, mid + half];
    };
    const [x0, x1] = grow(b.x0, b.x1), [y0, y1] = grow(b.y0, b.y1), [z0, z1] = grow(b.z0, b.z1);
    return { clue, box: { x0, x1, y0, y1, z0, z1 } };
  });
}

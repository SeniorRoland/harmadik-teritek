import { CHAPTER5, COAL_PRINTS, DECOR, FALLEN_CHAIR, FURNITURE, GROUND, HOUSE, INTERACT, PAST_1994, PLACEMENTS, SMALL_PROPS, STEP, TABLE_SETTING, TABLECLOTH, YARD, YARD_OBJECTS } from '../config';
import { COAL_STANDS, type CoalStand } from './Footprints';
import { atticTargets, ladderTargets } from './atticLayout';
import { type BelowThing, cellarTargets } from './cellarLayout';
import { bathShelfBoards } from './decor/layout';
import { type ModelId, MODELS } from '../core/assetManifest';
import type { ClueId } from '../story/types';
import type { Box } from './layout';
import { type PaperId, paperBoxes } from './papers';

type Size = readonly [number, number, number];
interface Place { x: number; y: number; z: number }

export interface PropBox {
  model: ModelId; box: Box; solid: boolean;
  /** Merre néz az eleje: 0 = dél (+Z), 90 = kelet (+X). */
  yaw: number;
  /** Hanyatt fekszik, a teteje nyugat felé. */
  lying?: boolean;
}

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
    { model: 'plate', box: standing(p, MODELS.plate.size), solid: false, yaw: 0 },
    { model: 'glassCup', box: standing(at(TABLE_SETTING.glass), MODELS.glassCup.size), solid: false, yaw: 0 },
    // Az evőeszköz hegye az asztal közepe felé mutat.
    { model: 'cutlery', box: standing(at(TABLE_SETTING.cutlery), dx === 0 ? cutlery : turned(cutlery)), solid: false, yaw: (Math.atan2(-dx, -dz) * 180) / Math.PI },
  ];
}
const thirdSetting = (): PropBox[] => settingBoxes(PLACEMENTS.settingThird, 0, -1);

/** A dobozokat együtt befoglaló doboz. */
const around = (all: readonly Box[]): Box => ({
  x0: Math.min(...all.map((b) => b.x0)), x1: Math.max(...all.map((b) => b.x1)),
  y0: Math.min(...all.map((b) => b.y0)), y1: Math.max(...all.map((b) => b.y1)),
  z0: Math.min(...all.map((b) => b.z0)), z1: Math.max(...all.map((b) => b.z1)),
});

/** WC-papír a fürdő polcán. A polc háta a nyugati falon van, a hossza a Z mentén fut. */
function shelfRolls(): PropBox[] {
  const { x, z, rolls, board } = DECOR.bathShelf, boards = bathShelfBoards();
  return rolls.map((r, i) => ({ model: 'toiletPaperRoll', box: standing({ x: x + r.out, y: boards[r.board]! + board + r.y, z: z - r.x }, MODELS.toiletPaperRoll.size), solid: false, yaw: [0, 90, 180, -90][i % 4]! }));
}

/** Amit Marci bácsi hoz a 2. fejezetben. Addig nem látszik. */
const TEA: readonly ModelId[] = ['thermos', 'mug'];
export const isTea = (p: PropBox): boolean => TEA.includes(p.model);
const tea = (prop: (model: ModelId, place: Place, yaw: number, solid: boolean) => PropBox): PropBox[] =>
  [prop('thermos', PLACEMENTS.thermos, 180, false), prop('mug', PLACEMENTS.mug, -90, false)];

/** Dani kabátja: a 2. fejezetben lóg a fogason, amíg fel nem veszi. */
export const isCoat = (p: PropBox): boolean => p.model === 'winterCoat';

/** Az összes modell helyettesítő doboza. A falra szerelt és az asztalon álló tárgyaknak nem lehet nekimenni. */
export function propBoxes(): PropBox[] {
  const P = PLACEMENTS;
  const prop = (model: ModelId, place: Place, yaw = 0, solid = true): PropBox => ({ model, box: standing(place, seen(model, yaw)), solid, yaw });
  const hung = (model: ModelId, place: Place, yaw = 0): PropBox => ({ model, box: centered(place, seen(model, yaw)), solid: false, yaw });
  return [
    prop('diningTable', P.table),
    prop('diningChair', P.chairDani), prop('diningChair', P.chairThird, 180),
    { model: 'diningChair', box: standing(P.chairAntal, lying(MODELS.diningChair.size)), solid: true, yaw: 90, lying: true },
    ...settingBoxes(P.settingDani, 0, 1), ...thirdSetting(), ...settingBoxes(P.settingAntal, 1, 0),
    prop('pot', P.pot, 0, false),
    prop('fireplace', P.fireplace, 90),
    prop('firewood', P.firewood),
    prop('armchair', P.armchair, 150),
    prop('dresser', P.dresser, -90),
    prop('radio', P.radio, -90, false),
    prop('wallClock', P.wallClock, 0, false),
    prop('kitchenCabinet', P.cabinetEast), prop('kitchenCabinet', P.cabinetWest),
    prop('stove', P.stove, -90),
    prop('pantryShelf', P.pantryShelf, 90),
    prop('bed', P.bed), prop('dresser', P.bedroomDresser, -90), prop('armchair', P.bedroomArmchair, 140),
    hung('coatRack', P.coatRack, -90), hung('winterCoat', P.winterCoat, -90),
    prop('washbasin', P.washbasin, -90), prop('toilet', P.toilet, -90), prop('showerTray', P.showerTray, -90),
    hung('showerHead', P.showerHead, -90), hung('bathroomMirror', P.bathroomMirror, -90),
    prop('telephone', P.telephone, 90, false), ...tea(prop),
    prop('washingMachine', P.washingMachine), hung('toiletPaperHolder', P.toiletPaperHolder), hung('towelRack', P.towelRack, -90), ...shelfRolls(),
  ];
}
/** A modell befoglaló mérete a megadott irányból. A ferdén álló tárgyé a szemből vett méret. */
const seen = (model: ModelId, yaw: number): Size => (Math.abs(yaw) === 90 ? turned(MODELS[model].size) : MODELS[model].size);

export interface Past1994 {
  /** Minden, ami modellből készül: székek és terítékek. */
  pieces: PropBox[];
  chairs: Box[]; familySettings: Box[]; emptySetting: Box; tree: Box;
}

/** Az 1994-es jelenet elrendezése. */
export function past1994Boxes(): Past1994 {
  const { settings, chairs, tree } = PAST_1994;
  const chair = (place: Place, yaw: number): PropBox => ({ model: 'diningChair', box: standing(place, seen('diningChair', yaw)), solid: true, yaw });
  const seats = [chair(PLACEMENTS.chairDani, 0), chair(chairs.empty, 180), chair(chairs.west, 90), chair(chairs.east, -90)];
  const family = [settingBoxes(settings.north, 0, 1), settingBoxes(settings.west, 1, 0), settingBoxes(settings.east, -1, 0)];
  const empty = thirdSetting();
  return {
    pieces: [...seats, ...family.flat(), ...empty],
    chairs: seats.map((s) => s.box),
    familySettings: family.map(([plate]) => plate!.box),
    emptySetting: empty[0]!.box,
    tree: standing({ x: tree.x, y: 0, z: tree.z }, [tree.radius * 2, tree.height, tree.radius * 2]),
  };
}

/** Futó az asztal hosszában, a két végén lelógva. */
export function tableclothBoxes(): Box[] {
  const [w, h, d] = MODELS.diningTable.size, { x, z } = PLACEMENTS.table, { thickness: t, inset, drop } = TABLECLOTH;
  const top: Box = { x0: x - w / 2 - t, x1: x + w / 2 + t, y0: h, y1: h + t, z0: z - d / 2 + inset, z1: z + d / 2 - inset };
  return [top, { ...top, x1: top.x0 + t, y0: h - drop, y1: h }, { ...top, x0: top.x1 - t, y0: h - drop, y1: h }];
}

/** A zuhanyzó tere az álarcos útkeresésében: Dani beállhat a tálcába, ő nem lép bele. */
export const showerBox = (): Box => {
  const { box } = propBoxes().find((p) => p.model === 'showerTray')!;
  return { ...box, y1: HOUSE.ceiling };
};

/** Saját geometriájú tárgyak. A fénykép képpel lefelé fekszik, a családi kép és a kulcsszög a keleti falon van. */
export const photoBox = (): Box => {
  const [w, h, t] = SMALL_PROPS.photo;
  return centered(PLACEMENTS.photo, [w, t, h]);
};
export const familyPhotoBox = (): Box => centered(PLACEMENTS.familyPhoto, turned(SMALL_PROPS.familyPhoto));
export const cellarHookBox = (): Box => centered(PLACEMENTS.cellarHook, turned(SMALL_PROPS.cellarHook));

/** A 2. fejezet megnézhető tárgyai. */
export type Thing2 = 'phone' | 'cup' | 'bejgli' | 'coat' | 'woodshed' | 'well';
/** A 3. fejezeté: a szekrény bújóhely, a többi a kislány képe, a létra és a padlás. */
export type Thing3 = PaperId | CoalStand | 'girl' | 'ladder' | 'climb' | 'climbDown' | 'helmet' | 'box' | 'diary' | 'envelope' | 'chairDiary' | 'chairUp' | BelowThing;
/** Az 5. fejezeté. */
export type Thing5 = 'fuelCan' | 'album';
export const isThing2 = (t: ThingId): t is Thing2 => ['phone', 'cup', 'bejgli', 'coat', 'woodshed', 'well'].includes(t);
export type ThingId = Thing2 | Thing3 | Thing5 | 'wardrobe';

/** Papa széke, ahová az álarcos visszatolja. */
export const rightedChairBox = (): Box => { const { x, z } = FALLEN_CHAIR.slide.at(-1)!; return standing({ x, y: 0, z }, seen('diningChair', FALLEN_CHAIR.yaw)); };

/** Annuska gyerekkori képe a háló falán. */
export const girlPicture = () => DECOR.pictures.find((p) => p.art === 'girl')!;
export function thingTargets(): { thing: ThingId; box: Box }[] {
  const of = (model: ModelId) => propBoxes().find((p) => p.model === model)!.box, r = DECOR.cakePlate.radius * 2;
  const { shed: s, stack, well: w } = YARD_OBJECTS, y = GROUND.level, girl = girlPicture();
  return [
    { thing: 'phone' as const, box: of('telephone') }, { thing: 'coat' as const, box: of('winterCoat') }, { thing: 'cup' as const, box: around([of('mug')]) },
    { thing: 'bejgli' as const, box: standing(PLACEMENTS.cakePlate, [r, 0.03, r]) },
    // A fásszín nyílása a farakás fölött: elölről bele lehet nézni, a szög a hátfalon van.
    { thing: 'woodshed' as const, box: { x0: s.x + s.room + 0.1, x1: s.x + s.width - 0.1, y0: y + stack.height, y1: y + s.front - 0.15, z0: s.z, z1: s.z + stack.depth + 0.05 } },
    // A 3. fejezet bújóhelye.
    { thing: 'wardrobe' as const, box: standing({ x: FURNITURE.wardrobe.x, y: 0, z: FURNITURE.wardrobe.z }, FURNITURE.wardrobe.size) },
    { thing: 'girl' as const, box: centered(girl, [0.04, girl.h + 0.08, girl.w + 0.08]) },
    { thing: 'chairUp' as const, box: rightedChairBox() },
    ...COAL_STANDS.map((id) => { const { at: { x, z } } = COAL_PRINTS.stands[id], r = COAL_PRINTS.reach; return { thing: id, box: { x0: x - r, x1: x + r, y0: 0, y1: 0.02, z0: z - r, z1: z + r } }; }),
    ...paperBoxes(), ...ladderTargets(), ...atticTargets(), ...cellarTargets(),
    { thing: 'fuelCan' as const, box: standing({ x: CHAPTER5.fuelCan.x, y, z: CHAPTER5.fuelCan.z }, [0.42, 0.24, 0.42]) },
    { thing: 'well' as const, box: standing({ x: w.x, y: y + 0.3, z: w.z }, [w.size, 1.3, w.size]) },
  ].map(({ thing, box }) => ({ thing, box: targetBox(box) }));
}

/** Láthatatlan célfelületek: a tárgynál kicsit nagyobbak, és minden irányban legalább 12 cm-esek. */
export function clueTargets(): { clue: ClueId; box: Box }[] {
  const props = propBoxes();
  const at = (p: Place) => {
    const found = props.find(({ box: b }) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y >= b.y0 && p.y < b.y1);
    if (!found) throw new Error('Nincs tárgy a megadott helyen.');
    return found.box;
  };
  const path: Box = {
    x0: YARD.gate.x - YARD.footprintPathWidth / 2, x1: YARD.gate.x + YARD.footprintPathWidth / 2, y0: GROUND.level, y1: GROUND.level,
    z0: HOUSE.depth + HOUSE.outerWall / 2 + STEP.depth, z1: YARD.gate.z,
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
  return targets.map(({ clue, box }) => ({ clue, box: targetBox(box) }));
}

function targetBox(b: Box): Box {
  const grow = (a0: number, a1: number): [number, number] => {
    const half = Math.max(a1 - a0 + INTERACT.targetMargin * 2, INTERACT.minTargetSize) / 2, mid = (a0 + a1) / 2;
    return [mid - half, mid + half];
  };
  const [x0, x1] = grow(b.x0, b.x1), [y0, y1] = grow(b.y0, b.y1), [z0, z1] = grow(b.z0, b.z1);
  return { x0, x1, y0, y1, z0, z1 };
}

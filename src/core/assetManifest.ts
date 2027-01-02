import { HOUSE, LAMP_MODEL, LIGHTS, SWITCH } from '../config';

/**
 * A szükséges modellek listája. A `size` a tárgy mérete méterben, szemből nézve (szélesség, magasság, mélység):
 * erre méretezzük a modellt. Ha a fájl hiányzik, ekkora szürke doboz kerül a helyére (SPEC 11).
 * A `front` ennyi fokkal fordítja a nyers modellt, hogy az eleje +Z felé nézzen.
 */
export interface ModelAsset { file: string; size: readonly [number, number, number]; count: number; front?: number }

export const MODELS = {
  diningChair: { file: 'models/dining_chair.glb', size: [0.45, 1.0, 0.5], count: 3 },
  diningTable: { file: 'models/dining_table.glb', size: [1.8, 0.76, 0.9], count: 1 },
  armchair: { file: 'models/armchair.glb', size: [0.8, 1.1, 0.8], count: 2 },
  fireplace: { file: 'models/fireplace.glb', size: [1.4, 1.2, 0.5], count: 1 },
  firewood: { file: 'models/firewood.glb', size: [0.5, 0.4, 0.35], count: 1 },
  plate: { file: 'models/plate.glb', size: [0.24, 0.03, 0.24], count: 3 },
  glassCup: { file: 'models/glass_cup.glb', size: [0.07, 0.13, 0.07], count: 3 },
  /** Kés, villa és kanál egymás mellett; a hosszuk a tányér széléről befelé mutat. */
  cutlery: { file: 'models/cutlery.glb', size: [0.12, 0.02, 0.21], count: 3 },
  pot: { file: 'models/pot.glb', size: [0.25, 0.23, 0.32], count: 1 },
  radio: { file: 'models/radio.glb', size: [0.27, 0.39, 0.1], count: 1 },
  wallClock: { file: 'models/wall_clock.glb', size: [0.3, 0.6, 0.15], count: 1 },
  dresser: { file: 'models/dresser.glb', size: [0.85, 0.9, 0.45], count: 2, front: -90 },
  bed: { file: 'models/bed.glb', size: [1.0, 0.9, 2.0], count: 1 },
  kitchenCabinet: { file: 'models/kitchen_cabinet.glb', size: [1.2, 0.9, 0.6], count: 2, front: 90 },
  stove: { file: 'models/stove.glb', size: [0.6, 0.9, 0.6], count: 1 },
  pantryShelf: { file: 'models/pantry_shelf.glb', size: [1.2, 1.9, 0.35], count: 1 },
  coatRack: { file: 'models/coat_rack.glb', size: [0.9, 0.25, 0.1], count: 1 },
  /** A fürdő darabjai. A zuhanyoszlop karja a nyers modellben oldalra áll. */
  washbasin: { file: 'models/washbasin.glb', size: [0.64, 1.04, 0.51], count: 1 },
  toilet: { file: 'models/toilet.glb', size: [0.48, 0.75, 0.61], count: 1 },
  showerTray: { file: 'models/shower_tray.glb', size: [0.9, 0.15, 0.9], count: 1 },
  showerHead: { file: 'models/shower_head.glb', size: [0.32, 1.2, 0.61], count: 1, front: -90 },
  bathroomMirror: { file: 'models/bathroom_mirror.glb', size: [0.55, 0.645, 0.022], count: 1 },
  /** A mélysége a nyitott ajtóval együtt értendő. */
  washingMachine: { file: 'models/washing_machine.glb', size: [0.625, 0.85, 0.876], count: 1, front: 90 },
  toiletPaperHolder: { file: 'models/toilet_paper_holder.glb', size: [0.15, 0.183, 0.136], count: 1, front: -90 },
  /** A fürdő polcán: kettős sorban és a kosárban. */
  toiletPaperRoll: { file: 'models/toilet_paper_roll.glb', size: [0.105, 0.094, 0.105], count: 10 },
  towelRack: { file: 'models/towel_rack.glb', size: [0.5, 0.4, 0.073], count: 1, front: -90 },
  /** A helyét a `world/Lamps.ts` adja. */
  wallLamp: { file: 'models/wall_lamp.glb', size: [0.5, 0.104, 0.051], count: 1 },
  /** Ajtók és ablak: a helyüket és a lap–tok szétválasztást a `world/openings.ts` végzi. */
  /** A bánya bejárati ajtaja; a részei (`leaf`, `handle`, `frame`) a tools/prepare_model.mjs-ből jönnek. */
  mineDoor: { file: 'models/mine_door.glb', size: [1.0, 2.1, 0.06], count: 3 },
  interiorDoor: { file: 'models/interior_door.glb', size: [0.9, 2.05, 0.05], count: 8 },
  frontDoor: { file: 'models/front_door.glb', size: [1.0, 2.1, 0.08], count: 1 },
  window: { file: 'models/window.glb', size: [2.0, 1.4, 0.15], count: 2 },
  /** A helyét a `world/Switches.ts` adja. */
  lightSwitch: { file: 'models/light_switch.glb', size: SWITCH.size, count: 6 },
  /** Az étkező lámpájának mérete. A kisebbeket és a zsinór hosszát a `world/Lamps.ts` állítja be. */
  lamp: { file: 'models/lamp.glb', size: [LAMP_MODEL.width, HOUSE.ceiling - LIGHTS.lamp.y + LAMP_MODEL.bulbCenter * LAMP_MODEL.width, LAMP_MODEL.width], count: 5 },
  /** Mellszobrok a záró jelenethez és a fényképhez. Az origójuk a két szem között van (`tools/convert_avatars.py`). */
  daniBust: { file: 'models/dani_bust.glb', size: [0.58, 0.84, 0.32], count: 1 },
  /** Dani teste belső nézethez, fej és kéz nélkül. A mérete a széttárt felkarokkal együtt értendő. */
  daniBody: { file: 'models/dani_body.glb', size: [1.63, 1.52, 0.4], count: 1 },
  /** Marci bácsi, mozgásokkal (`tools/convert_characters.py`). Az origója a talpak között van. */
  marci: { file: 'models/marci.glb', size: [0.6, 1.8, 0.36], count: 1 },
  /** Rácz Gábor, télikabátban, mozgásokkal. */
  gabor: { file: 'models/gabor.glb', size: [0.6, 1.8, 0.36], count: 1 },
  /** A padlás limlomja (3. fejezet). A helyüket az `ATTIC.models` adja. */
  sewingMachine: { file: 'models/sewing_machine.glb', size: [0.92, 1.09, 0.53], count: 1 },
  dressForm: { file: 'models/dress_form.glb', size: [0.39, 1.45, 0.45], count: 1 },
  rockingHorse: { file: 'models/rocking_horse.glb', size: [0.95, 0.71, 0.27], count: 1 },
  gramophone: { file: 'models/gramophone.glb', size: [0.42, 0.51, 0.39], count: 1 },
  oilLamp: { file: 'models/oil_lamp.glb', size: [0.17, 0.43, 0.17], count: 1 },
  wickerBasket: { file: 'models/wicker_basket.glb', size: [0.42, 0.28, 0.42], count: 1 },
  bicycle: { file: 'models/bicycle.glb', size: [0.49, 1, 1.82], count: 1 },
  /** A bányaüzem tárgyai (4. fejezet, az M20-tól kerülnek a helyükre). A magnó külön mozgó részei: `reelLeft`, `reelRight`, `needleLeft`, `needleRight`. */
  tapeRecorder: { file: 'models/tape_recorder.glb', size: [0.54, 0.505, 0.324], count: 1 },
  mineCart: { file: 'models/mine_cart.glb', size: [0.97, 1.38, 1.88], count: 1 },
  deskOffice: { file: 'models/desk_office.glb', size: [2, 0.79, 0.95], count: 1 },
  officeChair: { file: 'models/office_chair.glb', size: [0.62, 0.83, 0.59], count: 1 },
  /** Az álarcos alak (3. fejezet): Marci bácsi csontváza és mozgása, saját készítésű álarccal, csuklyával és kabáttal. */
  masked: { file: 'models/masked.glb', size: [0.6, 1.8, 0.4], count: 1 },
  /** A polgármester hókotrója, a tolólappal együtt. A részei (`door`, `glass`, `lens`, `tail`, `cab`, `dash`) a tools/convert_plow.py-ból jönnek, a fényeit a `world/Plow.ts` adja. */
  snowPlow: { file: 'models/snow_plow.glb', size: [2.35, 2.31, 5.06], count: 1, front: 0 },
  /** Tárcsás telefon az előszobában, az 1. fejezettől. Kagylózsinórral együtt. */
  telephone: { file: 'models/telephone.glb', size: [0.41, 0.133, 0.265], count: 1 },
  /** Dani kabátja az előszobai fogason a 2. fejezetben, amíg fel nem veszi. */
  winterCoat: { file: 'models/winter_coat.glb', size: [0.54, 0.95, 0.24], count: 1 },
  /** Marci bácsi teszi le a konyhában. A bögre füle +X felé áll. */
  thermos: { file: 'models/thermos.glb', size: [0.129, 0.32, 0.159], count: 1 },
  mug: { file: 'models/mug.glb', size: [0.115, 0.087, 0.094], count: 1 },
  antalBust: { file: 'models/antal_bust.glb', size: [0.6, 0.84, 0.32], count: 1 },
} as const satisfies Record<string, ModelAsset>;

export type ModelId = keyof typeof MODELS;
export const OPENING_IDS = ['interiorDoor', 'frontDoor', 'window'] as const satisfies readonly ModelId[];
export type OpeningId = (typeof OPENING_IDS)[number];

/** Minden méret és időzítés egy helyen. Hossz: méter, idő: másodperc, szög: fok. Forrás: docs/SPEC.md */

export const PLAYER = {
  eyeHeight: 1.7, crouchEyeHeight: 1.05,
  walkSpeed: 1.9, fastSpeed: 2.9,
  acceleration: 10, deceleration: 12,
  capsuleRadius: 0.28, capsuleHeight: 1.78,
  stepHeight: 0.25, headBob: 0.015, strideLength: 0.7,
  /** A szemmagasság (guggolás, lépcső) ennyi idő alatt simul be. */
  eyeSmoothTime: 0.08,
  start: { x: 6, z: 28.5, yawDeg: 0 }, // 0 fok = észak (-Z)
} as const;

export const CAMERA = {
  horizontalFovDeg: 90, minHorizontalFovDeg: 75, maxHorizontalFovDeg: 105,
  near: 0.05, far: 80,
} as const;

/** Az ütközés rögzített, kis lépésekben fut, így nem lehet átugrani a falat. */
export const PHYSICS = {
  maxStep: 1 / 120, maxFrameDelta: 0.1, resolveIterations: 8, skin: 1e-4,
} as const;

export const INTERACT = {
  range: 2, minTargetSize: 0.12, targetMargin: 0.02,
  inspectDistance: 0.35, inspectZoomMin: 0.8, inspectZoomMax: 2, backgroundDim: 0.6,
} as const;

export const INSPECT = {
  /** Radián képpontonként, illetve nagyítás görgőegységenként. */
  dragSpeed: 0.008, wheelSpeed: 0.0012,
  /** A fénykép hátlapja akkor elolvasott, ha ennyire szemből és ennyi ideig látszik. */
  readAngleDeg: 40, readTime: 0.8,
} as const;

export interface Rect { x0: number; x1: number; z0: number; z1: number }
export interface Room extends Rect { id: string; name: string; accessible: boolean }

export const HOUSE = { width: 12, depth: 9, ceiling: 2.75, outerWall: 0.4, innerWall: 0.12 } as const;

/** Origó: a ház északnyugati sarka. X kelet, Z dél, Y fel. Faltengelyre értve. */
export const ROOMS: readonly Room[] = [
  { id: 'living', name: 'Nappali-étkező', x0: 0, x1: 5, z0: 3, z1: 9, accessible: true },
  { id: 'hall', name: 'Előszoba', x0: 5, x1: 7, z0: 4, z1: 9, accessible: true },
  { id: 'kitchen', name: 'Konyha', x0: 5, x1: 9, z0: 0, z1: 4, accessible: true },
  { id: 'pantry', name: 'Kamra', x0: 3, x1: 5, z0: 0, z1: 3, accessible: true },
  { id: 'bedroom', name: 'Háló', x0: 7, x1: 12, z0: 4, z1: 9, accessible: true },
  { id: 'study', name: 'Dolgozószoba', x0: 0, x1: 3, z0: 0, z1: 3, accessible: false },
  { id: 'bath', name: 'Fürdő', x0: 9, x1: 12, z0: 0, z1: 4, accessible: false },
];

export interface DoorDef {
  id: string; x: number; z: number;
  /** A fal iránya, amelyben az ajtó van. */
  wall: 'x' | 'z';
  width: number; height: number;
  state: 'closed' | 'ajar' | 'locked';
  /** A zsanér a nyílás kisebb vagy nagyobb koordinátájú szélén van. */
  hinge: 'min' | 'max';
  /** Merre nyílik: a falra merőleges tengely negatív vagy pozitív iránya. */
  swing: -1 | 1;
}

export const DOOR = {
  thickness: 0.04, gap: 0.005, openAngleDeg: 90, ajarAngleDeg: 12, openTime: 0.8,
  handle: { height: 1.0, inset: 0.08, size: 0.1 },
  /** A bejárat ilyen mélyen a házban lévő játékos mögött csukódik be. */
  frontAutoCloseDepth: 1.4,
} as const;

export const DOORS: readonly DoorDef[] = [
  { id: 'front', x: 6, z: 9, wall: 'x', width: 1.0, height: 2.1, state: 'closed', hinge: 'max', swing: -1 },
  { id: 'hall-living', x: 5, z: 6.5, wall: 'z', width: 0.9, height: 2.05, state: 'ajar', hinge: 'max', swing: -1 },
  { id: 'hall-kitchen', x: 6, z: 4, wall: 'x', width: 0.9, height: 2.05, state: 'closed', hinge: 'min', swing: -1 },
  { id: 'hall-bedroom', x: 7, z: 6.5, wall: 'z', width: 0.9, height: 2.05, state: 'closed', hinge: 'max', swing: 1 },
  { id: 'kitchen-pantry', x: 5, z: 1.5, wall: 'z', width: 0.9, height: 2.05, state: 'closed', hinge: 'max', swing: 1 },
  { id: 'back', x: 7, z: 0, wall: 'x', width: 0.9, height: 2.05, state: 'locked', hinge: 'min', swing: 1 },
  { id: 'study', x: 1.5, z: 3, wall: 'x', width: 0.9, height: 2.05, state: 'locked', hinge: 'min', swing: -1 },
  { id: 'bath', x: 9, z: 2, wall: 'z', width: 0.9, height: 2.05, state: 'locked', hinge: 'min', swing: 1 },
  { id: 'cellar', x: 4, z: 0.1, wall: 'x', width: 0.9, height: 2.05, state: 'locked', hinge: 'min', swing: 1 },
];

export const WINDOWS = [
  { id: 'living', x: 2.5, z: 9, width: 1.6, height: 1.3, sill: 0.85 },
  { id: 'bedroom', x: 9.5, z: 9, width: 1.4, height: 1.3, sill: 0.85 },
] as const;

/** Szerkezeti méretek, amelyeket a SPEC 4 nem rögzít. */
export const STRUCTURE = {
  slab: 0.2, glassThickness: 0.02,
  /** A pinceajtó fülkéje mögött ennyi fal marad az ajtólap síkjáig. */
  nicheClearance: 0.03,
} as const;

export const PLACEMENTS = {
  fireplace: { x: 0.3, y: 0, z: 6.8 },
  table: { x: 2.6, y: 0, z: 5.0 },
  chairAntal: { x: 1.2, y: 0, z: 5.3 },
  photo: { x: 1.55, y: 0.01, z: 5.75 },
  chairDani: { x: 2.6, y: 0, z: 4.2 },
  chairThird: { x: 2.6, y: 0, z: 5.8 },
  radio: { x: 4.6, y: 0.9, z: 3.5 },
  familyPhoto: { x: 4.93, y: 1.55, z: 8.0 },
  cellarHook: { x: 4.85, y: 1.5, z: 0.6 },
  dresser: { x: 4.715, y: 0, z: 3.57 },
  armchair: { x: 0.8, y: 0, z: 8.3 },
  firewood: { x: 0.46, y: 0, z: 5.8 },
  settingDani: { x: 2.6, y: 0.76, z: 4.74 },
  settingThird: { x: 2.6, y: 0.76, z: 5.26 },
  settingAntal: { x: 1.95, y: 0.76, z: 5.0 },
  pot: { x: 3.15, y: 0.76, z: 5.0 },
  wallClock: { x: 3.6, y: 1.5, z: 3.135 },
  cabinetEast: { x: 8.3, y: 0, z: 0.5 },
  cabinetWest: { x: 5.7, y: 0, z: 0.5 },
  stove: { x: 8.63, y: 0, z: 3.2 },
  pantryShelf: { x: 3.245, y: 0, z: 1.6 },
  bed: { x: 11.29, y: 0, z: 5.08 },
  coatRack: { x: 6.85, y: 1.7, z: 5.2 },
  knockSource: { x: 4.0, y: -1.8, z: 1.5 },
} as const;

/** Egy teríték a tányér közepétől, az ott ülő felől nézve: jobbra és előre. */
export const TABLE_SETTING = {
  glass: { right: 0.13, forward: 0.17 }, cutlery: { right: 0.19, forward: 0 },
} as const;

/** Saját geometriájú kis tárgyak: szélesség, magasság, vastagság. */
export const SMALL_PROPS = {
  photo: [0.13, 0.09, 0.002], familyPhoto: [0.3, 0.22, 0.03], cellarHook: [0.03, 0.06, 0.05],
} as const;

export const ZONES = {
  /** A ház mögötti sáv szélessége, ahol Dani észreveszi az érintetlen havat. */
  behindHouseDepth: 5,
} as const;

/** Az 1994-es karácsony tárgyai. Az üres teríték ugyanott van, ahol ma a harmadik. */
export const PAST_1994 = {
  tree: { x: 3.7, z: 3.62, radius: 0.5, height: 2.1, trunk: 0.25, tiers: 4, lights: 34 },
  settings: { north: { x: 2.6, y: 0.76, z: 4.74 }, west: { x: 1.95, y: 0.76, z: 5.0 }, east: { x: 3.25, y: 0.76, z: 5.0 } },
  /** Az üres hely széke félre van húzva, különben eltakarná a tányért a képen. */
  chairs: { empty: { x: 2.1, y: 0, z: 5.85 }, west: { x: 1.4, y: 0, z: 5.0 }, east: { x: 3.8, y: 0, z: 5.0 } },
  plate: { radius: 0.13, height: 0.02 }, food: { radius: 0.1, height: 0.05 }, glass: { radius: 0.03, height: 0.13 },
} as const;

/** A koppanás után a kamra mennyezetéről hulló por. */
export const DUST = { count: 160, duration: 5, fallSpeed: 0.75, drift: 0.12, size: 0.012 } as const;

export const YARD = {
  bounds: { x0: -9, x1: 21, z0: -8, z1: 30 },
  gate: { x: 6, z: 27 },
  footprintStride: 0.7, footprintSize: [0.11, 0.01, 0.29], footprintSpread: 0.11, footprintPathWidth: 0.6, maxPlayerPrints: 400,
  gateWidth: 1.4, fenceHeight: 1.3, fenceThickness: 0.1,
  /** A kapun kívüli utat hófal zárja le a határon. */
  snowbankHeight: 0.6, snowbankThickness: 0.8,
  /** A talaj ennyivel nyúlik a határon túlra, a ködbe. */
  groundMargin: 45,
  fogNear: 8, fogFar: 42,
  villageLightRadius: 0.25,
  /** A CAMERA.far távolságon belül maradnak, és a kaputól nézve nem takarja őket a ház. */
  villageLights: [
    { x: -30, y: 3.2, z: -30 }, { x: -20, y: 4.1, z: -38 }, { x: 34, y: 2.8, z: -34 }, { x: 46, y: 3.4, z: 8 },
  ],
} as const;

export const STORY = {
  rumbleMinClues: 4, rumbleDelay: 8,
  knockMinClues: 7, knockMinAfterRumble: 40, knockFallbackIdle: 300,
  /** Vizsgálódás után ennyit várunk, mielőtt jelenet indulhat. */
  cooldownAfterUi: 3,
  hintSay: 90, hintSound: 180, hintNotebook: 300,
} as const;

/** Az intro lépései másodpercben. A kép `fadeAt` és `duration` között nyílik fel. */
export const INTRO = { voicemailAt: 1, fadeAt: 13.5, duration: 16.5 } as const;

/** A döndülés hossza, és mikor csördülnek meg a poharak. */
export const RUMBLE = { duration: 6, glassRattle: 0.8 } as const;

/** Egy felirat ideje: alap + karakterenként. */
export const SUBTITLE = { baseTime: 1.5, perCharacter: 0.06 } as const;

/** 8.1 jelenet, másodpercben a kezdetétől. */
export const KNOCK_TIMELINE = {
  radioCrackle: 0, radioOff: 2.5, ambientDuck: 2.5, ambientDuckTime: 4, ambientLevel: 0.3,
  silence: 7, silenceFade: 0.6, firstKnocks: 9, knockCount: 3, knockInterval: 0.9, secondKnocks: 14.5, secondKnockGain: 0.7,
  dust: 17, daniLine: 19, ambientReturn: 22, ambientReturnTime: 8, end: 30,
} as const;

export const FAMILY_PHOTO_ALIGN = {
  camera: { x: 4.4, y: 1.55, z: 8.3 }, target: { x: 2.6, y: 0.8, z: 5.0 },
  posTolerance: 0.35, angleToleranceDeg: 6,
  relaxedAfter: 120, relaxedPosTolerance: 0.6, relaxedAngleToleranceDeg: 10,
  holdTime: 0.6, snapTime: 0.8, pastDuration: 6, verticalFovDeg: 45,
  /** A kép oldalaránya, a SMALL_PROPS.familyPhoto szerint. */
  aspect: 0.3 / 0.22,
  textureHeight: 1024,
  /** Kézben tartva ennyire takar, és távol ennyi mipszinttel életlenebb. */
  heldOpacity: 0.55, maxBlur: 5.5,
  /** A kép és a múlt közti áttűnés ideje. */
  fadeTime: 0.7,
  /** A múlt melegebb, szemcsés tónusa. */
  sepia: 0.45, warmth: [1.3, 1, 0.66], grain: 0.18,
  /** A falon lógó kép tónusa: a sötét szobában is kivehető legyen. */
  wallTint: [3.6, 3.6, 3.4],
} as const;

export const REFLECTION = {
  triggerDistance: 1.5, camera: { x: 2.5, y: 1.62, z: 8.2 }, bustZ: 9.8, blendTime: 1,
} as const;

export const AUDIO = {
  clearCutoff: 20000, occludedCutoff: 900, openDoorCutoff: 4000, cutoffFade: 0.15,
  /** A tompítás ennyi időnként számolódik újra. */
  occlusionInterval: 0.1,
  /** Ebben a magasságban vizsgáljuk a takarást: a bútorok fölött, az ajtók szemöldöke alatt. */
  occlusionHeight: 1.5,
  tileRooms: ['kitchen', 'pantry'],
  windFade: 1.2, groupFade: 0.2,
  crouchStepVolume: 0.45, fastStepVolume: 1.4,
  /** Az intro telefonzöreje és a rádió recsegése, számított zaj. */
  staticVolume: 0.05,
  /** Az illesztés zúgása ennyi idő alatt követi a közeledést. */
  humFade: 0.25,
  crackle: { steps: 22, min: 0.05, max: 1.1 },
  hintVolume: 0.5,
  /** Hangerő, és térbeli hangnál az a távolság, amelyen belül nem halkul. */
  levels: {
    wind_out: { volume: 0.4 }, wind_in: { volume: 0.4 },
    fire_loop: { volume: 1.3, refDistance: 1.2 }, clock_loop: { volume: 0.5, refDistance: 0.8 },
    radio_loop: { volume: 0.6, refDistance: 4 },
    steps_snow: { volume: 0.35 }, steps_wood: { volume: 0.35 }, steps_tile: { volume: 0.3 },
    door_open: { volume: 0.7, refDistance: 1.2 }, door_close: { volume: 0.8, refDistance: 1.5 },
    door_locked: { volume: 0.7, refDistance: 1.2 },
    rumble: { volume: 1, refDistance: 6 }, glass_rattle: { volume: 0.7, refDistance: 1.5 },
    knock_pipe: { volume: 1, refDistance: 3 },
    breath: { volume: 0.3 }, align_hum: { volume: 0.3 },
  },
} as const;

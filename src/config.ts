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
  /** Radián képpontonként, 100%-os egérérzékenységnél. */
  lookSpeed: 0.0022,
  near: 0.05, far: 80,
} as const;

/** A beállítások határai. A hangerő és a fényerő szorzó, 1 = 100%. */
export const SETTINGS = {
  fov: { min: CAMERA.minHorizontalFovDeg, max: CAMERA.maxHorizontalFovDeg, step: 1, initial: CAMERA.horizontalFovDeg, unit: '°' },
  sensitivity: { min: 0.2, max: 3, step: 0.05, initial: 1, unit: '%' },
  brightness: { min: 0.7, max: 1.5, step: 0.02, initial: 1, unit: '%' },
  ambient: { min: 0, max: 1, step: 0.05, initial: 1, unit: '%' },
  voice: { min: 0, max: 1, step: 0.05, initial: 1, unit: '%' },
  sfx: { min: 0, max: 1, step: 0.05, initial: 1, unit: '%' },
  subtitleScale: { small: 0.8, medium: 1, large: 1.35 },
  /** A fényerő-beállítás bal és jobb jele, 0..1. */
  marks: [0.05, 0.2],
} as const;

/** A főmenü háttere: a ház az udvar felől. */
export const MENU = { camera: { x: 7.2, y: 1.6, z: 17.5 }, yawDeg: 40, pitchDeg: 3, horizontalFovDeg: 72 } as const;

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
  { id: 'living', x: 2.5, z: 9, width: 2, height: 1.4, sill: 0.75 },
  { id: 'bedroom', x: 9.5, z: 9, width: 2, height: 1.4, sill: 0.75 },
] as const;

/** Az ablakmodell síkja ennyivel van a fal belső síkja mögött. A függöny így éppen a fal előtt lóg. */
export const WINDOW_MODEL = { inset: 0.04, halfDepth: 0.075, /** A függöny színe: dohánybarna. */ curtain: 0x6b5138 } as const;

/** Jégvirág az üveg külső oldalán, és hó a párkányon. */
export const FROST = { lift: 0.004, opacity: 0.68, sill: { height: 0.085, over: 0.03 } } as const;

/** Villanykapcsolók: a fal síkjában, a `yaw` irányba néznek (0 = dél, 90 = kelet). Az ajtó kilincs felőli oldalán vannak. */
export const SWITCH = { height: 1.2, size: [0.083, 0.115, 0.016] } as const;
export const SWITCHES = [
  { room: 'living', x: 4.94, z: 5.85, yaw: -90 },
  { room: 'hall', x: 5.25, z: 8.8, yaw: 180 },
  { room: 'kitchen', x: 6.68, z: 3.94, yaw: 180 },
  { room: 'bedroom', x: 7.06, z: 5.85, yaw: 90 },
  { room: 'pantry', x: 4.94, z: 0.84, yaw: -90 },
] as const;

/** Az ajtótok ennyivel áll ki a falból. A bejárati modellben a lap és a tok egy háló, itt válik ketté (a modell méreteivel). */
export const DOOR_FRAME = {
  reveal: 0.02,
  /** Ennyivel szűkebb a tok a falnyílásnál, oldalt és fent, hogy a vakolat széle ne látsszon. */
  overlap: 0.006, lining: 0.012,
  /** A tok nyílásának magassága a tok teljes magasságához képest, a két modellben. */
  innerTop: { interior: 2.02 / 2.1, front: 2.369 / 2.464 },
  /** A bejárati ajtó festésének világosítása: a nyers textúra majdnem fekete. */
  frontTint: [9.5, 6.6, 4.3],
  frontSplit: { halfWidth: 0.655, height: 2.369 },
} as const;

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
  armchair: { x: 0.77, y: 0, z: 8.2 },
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
  bedroomDresser: { x: 11.7, y: 0, z: 7.35 },
  bedroomArmchair: { x: 7.62, y: 0, z: 8.2 },
  coatRack: { x: 6.85, y: 1.7, z: 5.2 },
  knockSource: { x: 4.0, y: -1.8, z: 1.5 },
} as const;

/** Egy teríték a tányér közepétől, az ott ülő felől nézve: jobbra és előre. */
export const TABLE_SETTING = {
  glass: { right: 0.13, forward: 0.17 }, cutlery: { right: 0.19, forward: 0 },
} as const;

/** Leves a mai tányérokban. A harmadik terítékből ettek, ott alig maradt. */
export const FOOD = {
  radius: 0.078, depth: 0.004, lift: 0.019, eatenIndex: 1, eatenRadius: 0.05, eatenLift: 0.01,
} as const;
/** Terítő: az asztallap széléig ennyi marad, és ennyire lóg le a rövid oldalakon. */
export const TABLECLOTH = { thickness: 0.003, inset: 0.12, drop: 0.16 } as const;

/** Saját geometriájú kis tárgyak: szélesség, magasság, vastagság. */
export const SMALL_PROPS = {
  photo: [0.13, 0.09, 0.002], familyPhoto: [0.3, 0.22, 0.03], cellarHook: [0.03, 0.06, 0.05],
} as const;

/** Saját geometriájú bútorok a hálóban, dél felé nézve. A hely az aljuk közepe. */
export const FURNITURE = {
  wardrobe: { x: 8.9, z: 4.36, size: [1.3, 2.0, 0.58] }, nightstand: { x: 10.46, z: 4.28, size: [0.44, 0.6, 0.38] },
  knobRadius: 0.014, tint: 0xffffff,
} as const;
export const RUG = { x: 9.85, z: 5.95, size: [1.25, 1.85], thickness: 0.012 } as const;
/** Az ágy és a fotelek a fénytérképhez: a matrac és a támla külön, mert egy tömör doboz mögött fekete lenne a fal. */
export const BAKE_BED = { under: 0.25, mattress: 0.5, headboard: 0.08 } as const;
export const MATTRESS_MODELS = ['armchair'] as const;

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
  food: { radius: 0.07, height: 0.035, lift: 0.01 },
} as const;

/** A koppanás után a kamra mennyezetéről hulló por. */
export const DUST = { count: 160, duration: 5, fallSpeed: 0.75, drift: 0.12, size: 0.012 } as const;

export const YARD = {
  bounds: { x0: -9, x1: 21, z0: -8, z1: 30 },
  gate: { x: 6, z: 27 },
  footprintStride: 0.7, footprintPathWidth: 0.6, maxPlayerPrints: 400,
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

/** Hány méter fér egy felületi textúrára. */
export const SURFACES = { floor: 2, plaster: 2.5, tile: 1.6, snow: 3, wood: 1, brick: 1, rug: 1 } as const;

/** Beégetett fény (tools/bake_lightmaps.py). A `range` a képen tárolható legnagyobb érték. */
export const LIGHTMAP = {
  size: 2048, padding: 4, range: 2, groundMargin: 3,
  /** Alapréteg (hold, ég, tűz) és lámpánként egy: `textures/lightmap_<név>_<réteg>.webp`. Az udvarra csak az ablakos szobák világítanak ki. */
  layers: { house: ['base', 'living', 'kitchen', 'hall', 'bedroom', 'pantry'], ground: ['base', 'living', 'bedroom'] },
  /** Derengés a sötét helyiségekben, a térkép egységében. */
  fill: [0.0105, 0.0112, 0.014],
} as const;

/** Meleg fény 2200–2700 K. A tűz és az étkezőlámpa valós idejű, a többi be van égetve. */
export const LIGHTS = {
  fire: { color: 0xffac6a, intensity: 7, distance: 12, forward: 0.65, height: 0.45 },
  lamp: { room: 'living', x: 2.6, y: 2.0, z: 5.0, color: 0xffc78f, intensity: 9, angleDeg: 62, penumbra: 0.75, distance: 7 },
  /** Mennyezeti izzók, csak a fénytérképen. */
  static: [
    { room: 'kitchen', x: 7.2, y: 2.35, z: 2.1, intensity: 7 },
    { room: 'hall', x: 6, y: 2.35, z: 6.6, intensity: 3 },
    { room: 'bedroom', x: 9.6, y: 2.35, z: 6.4, intensity: 4.8 },
    { room: 'pantry', x: 4, y: 2.35, z: 1.6, intensity: 1.3 },
  ],
  /** A játék elején égő lámpák. */
  litAtStart: ['living', 'hall'],
  /** Az izzó és az ernyő belsejének izzása. */
  bulbGlow: 7, shadeGlow: 1.1,
  /** Hold és égbolt, csak a fénytérképen és az éjszakai tükröződésben. */
  moon: { x: 14, y: 12, z: 20, color: 0xc3d0e8, intensity: 0.26 }, sky: { color: 0x5f6f8f, intensity: 0.07 },
  /** Pótlás, ha nincs fénytérkép. */
  fallback: 0.7,
} as const;

/**
 * A lámpamodell: az étkezőé nagyobb, a többi kisebb (átmérő, méter). A többi szám a modell szélességéhez mért arány,
 * az izzó aljától mérve: az izzó közepe és sugara, az ernyő alja, teteje és nyakának sugara, a zsinór közepe.
 */
export const LAMP_MODEL = { width: 0.42, smallWidth: 0.32, bulbCenter: 0.16, bulbRadius: 0.13, shadeBottom: 0.074, shadeTop: 0.434, neckRadius: 0.19, cordMiddle: 1.3 } as const;

/** A képszemcse erőssége, 0..1. */
export const GRAIN = 0.5;

/** Szobánként a környezet tükröződése, és a kinti éjszakai ég. */
export const PROBES = {
  /** A mennyezeti lámpás szobák tárgyai csak a tükröződésből kapnak fényt, ezért az erősebb. */
  ceilingLampIntensity: 2.4,
  height: 1.55, size: 128, blur: 0.02, moonRadius: 1.6, moonGlow: 14, snowGlow: 0x8c9dbd, surfaceIntensity: 0.25, propIntensity: 1.5,
} as const;

export const FIRE = {
  /** Kormos hátlap a lángok mögött. */
  soot: { width: 0.72, height: 0.55, color: 0x0d0805 },
  flicker: 0.15, width: 0.5, height: 0.42, depth: 0.16, forward: 0.12, base: 0.1, layers: 3, brightness: 1.9,
  /** A lángok sebessége, ha a játékos csökkentett villódzást kért. */
  calmSpeed: 0.3,
  /** Az utójátékban a nappali ablakán visszatükröződő tűz. */
  reflection: { size: 0.75, offset: 0.476, height: 1.15, opacity: 0.22, fadeTime: 4 },
} as const;

export const STEAM = { layers: 3, width: 0.13, height: 0.3, opacity: 0.1 } as const;

/** Kéményfüst: szélesség, magasság és a szél sodrása méterben. */
export const SMOKE = { width: 2.6, height: 5.5, lean: 2.2, lift: 0.02, opacity: 0.6, color: [0.05, 0.057, 0.072] } as const;

export const SNOWFALL = { count: 4500, box: 20, speed: 0.75, drift: 0.35, size: 0.018, opacity: 0.75 } as const;

/** Talpméret: hossz és szélesség. Az érkezőé 43-as, Danié 41-es. */
export const FOOTPRINTS = { arrival: [0.3, 0.115], player: [0.262, 0.1], lift: 0.006, spread: 0.1, /** A textúra ennyivel nagyobb a talpnál. */ margin: [1.25, 1.6] } as const;

export const PICKET = { width: 0.11, gap: 0.045, thickness: 0.025, rail: 0.07, railHeights: [0.3, 1.0] } as const;
export const ROOF = { overhang: 0.55, rise: 2.6, thickness: 0.22, snow: 0.14, chimney: { width: 0.7, height: 1.3, cap: 0.05, capHeight: 0.14, snow: 0.05, wall: 0.16 } } as const;
export const FRAME = { width: 0.09, depth: 0.03, mullion: 0.045 } as const;

/** Első indításkor ennyi ideig mérünk, és ezek a képkockaidők (ms) választanak minőséget. */
export const QUALITY_PROBE = { delay: 2, duration: 3, highBelow: 10, lowAbove: 20 } as const;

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
  wallTint: [2.7, 3.1, 3.6],
} as const;

/** 8.2 jelenet. A kamera a keleti ablaktábla közepe előtt áll, mert középen az osztóléc takarná az arcot. */
export const REFLECTION = {
  triggerDistance: 1.5, camera: { x: 2.95, y: 1.62, z: 8.2 }, blendTime: 1,
  /** Kicsit balra néz, így az arc a kép jobb felére kerül, a fénykép a bal felére. */
  turnDeg: 7, verticalFovDeg: 32,
  /** Ennyire halványul el közben a jégvirág, hogy ne takarja az arcot. */
  frostLevel: 0.2,
  glassLift: 0.005, roomOpacity: 0.28, faceOpacity: 0.55,
  /** A szoba tükörképe; a `clear` méteren belül minden kimarad az üvegtől számítva (keret, függöny). */
  room: { width: 1280, height: 800, verticalFovDeg: 54, clear: 0.3 },
  /** A fejtető ennyivel van a szem fölött. */
  bustTop: 0.12,
  /** A tűz Dani arcán: a szemhez képest, a nyugati oldalról. */
  light: { x: -0.6, y: -0.15, z: -1, intensity: 2.4 }, fill: { sky: 0x6f86b0, ground: 0x6b3a1c, intensity: 0.6 },
  flare: { rise: 0.5, fall: 2.5, peak: 2.2, rest: 1.35 },
  /** A kézben tartott fénykép a kamera előtt: félig felemelve, majd az arc mellett. */
  photo: { distance: 0.36, hidden: { x: -0.08, y: -0.22 }, low: { x: -0.08, y: -0.12 }, beside: { x: -0.103, y: 0.008 }, tiltDeg: 4 },
  /** A koppanás hangereje: távoli. */
  knockGain: 0.45, silenceTime: 0.4,
} as const;

/**
 * Az 1986-os fénykép: Antal és Imre a lámpakamra előtt. A méterek a két szem közti ponthoz mérnek,
 * a tábla és az óra helye a kép arányában van.
 */
export const MINERS_PHOTO = {
  width: 1664, height: 1152, border: 0.035, backgroundBlur: 1.6, grain: 0.09, vignette: 0.55, black: 0.07, white: 0.9,
  camera: { verticalFovDeg: 21, distance: 2, y: -0.07 },
  flash: { x: 0.5, y: 0.7, z: 2, intensity: 2.6, fill: 0.7 },
  antal: { x: -0.25, y: -0.03, z: 0, yawDeg: 6, tiltDeg: -1.5, jacket: 0x4a4a48, disguise: false },
  imre: { x: 0.21, y: 0.01, z: 0.05, yawDeg: -4, tiltDeg: 1.5, jacket: 0x353534, disguise: true },
  moustache: { y: -0.072, halfWidth: 0.036, halfHeight: 0.0085, droop: 0.007, thickness: 0.004, columns: 72, rows: 10, color: 0x4a3a2c },
  /** A sisak alól kilógó haj: a halántéktól hátul körbe. Az `openDeg` az arc felőli nyílás fele. */
  hair: { top: 0.06, bottom: -0.062, z: -0.085, radius: [0.088, 0.105], openDeg: 66, bulge: 0.14, columns: 420, rows: 8, color: 0x4a3a2c },
  helmet: {
    y: 0.052, z: -0.075, radius: [0.103, 0.112, 0.128], brim: { width: 0.12, height: 0.012 }, tiltDeg: -6, color: 0xd9d6cc,
    lamp: { radius: 0.021, depth: 0.04, y: 0.04, forward: -0.012 },
  },
  clock: { hour: 13, minute: 30, x: 0.47, y: 0.13, radius: 0.085 },
  board: { first: 301, columns: 6, rows: 5, missing: 317, x: 0.76, y: 0.07, width: 0.215, height: 0.5 },
} as const;

/** 8.2 jelenet, másodpercben a kezdetétől. A mondat után két másodperc csend, aztán egyetlen koppanás. */
export const REFLECTION_TIMELINE = {
  photoUp: 0.4, photoUpTime: 1.2, room: 1, roomTime: 2, flare: 4, faceTime: 1.8,
  photoBeside: 7.5, photoBesideTime: 1.6, line: 11, knock: 15.4, black: 17.4, title: 18.4, end: 23,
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
    door_locked: { volume: 0.7, refDistance: 1.2 }, light_switch: { volume: 0.6, refDistance: 0.8 },
    rumble: { volume: 1, refDistance: 6 }, glass_rattle: { volume: 0.7, refDistance: 1.5 },
    knock_pipe: { volume: 1, refDistance: 3 },
    breath: { volume: 0.3 }, align_hum: { volume: 0.3 },
  },
} as const;

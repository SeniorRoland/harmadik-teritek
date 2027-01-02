/** Minden méret és időzítés egy helyen. Hossz: méter, idő: másodperc, szög: fok. Forrás: docs/SPEC.md */

export const PLAYER = {
  eyeHeight: 1.7, crouchEyeHeight: 1.05,
  walkSpeed: 1.9, fastSpeed: 2.9,
  acceleration: 10, deceleration: 12,
  capsuleRadius: 0.28, capsuleHeight: 1.78,
  stepHeight: 0.25, headBob: 0.015,
  /** Egy lépés hossza sétánál és futásnál. Együtt adják a természetes ütemet: 2,2 és 2,6 lépés másodpercenként. */
  strideLength: 0.85, fastStrideLength: 1.1,
  /** A szemmagasság (guggolás, lépcső) ennyi idő alatt simul be. */
  eyeSmoothTime: 0.08,
  /** A falu széle, a járdán: 0 fok = észak (-Z), −90 = kelet. */
  start: { x: -26, z: 28.6, yawDeg: -90 },
} as const;

/** Dani teste belső nézetben. Méter, radián, másodperc. */
export const BODY = {
  /** A szem helye a modellben, és ennyivel kerül lenézve előrébb. */
  eye: { y: 1.686, z: 0.17 }, lookAhead: 0.1, lookLean: 0.1, crouchLean: 0.62,
  /** A talp a test közepe mögött; a boka helye a talp elejéhez képest. */
  back: 0.06, ankle: { height: 0.102, toBall: 0.13, ball: 0.06 },
  /** Ekkora sebességtől lép a megtett út szerint. A talp ennyi lépéssel a test előtt ér le, és ennyivel mögötte emelkedik el; gyorsan menve rövidebb a támasz. */
  movingSpeed: 0.25, before: { walk: 0.42, fast: 0.32 }, after: { walk: 0.62, fast: 0.48 }, lift: 0.09, toeOff: 0.65, heelStrike: 0.22, backRoll: 0.35,
  hipTurn: 0.75, hipRate: 9, backwardFrom: 1.75, torsoTurn: 0.45,
  /** Állva ekkora eltérésnél lép a test alá. */
  stepWhen: { distance: 0.12, turn: 0.6 }, stepTime: 0.32, settleRate: 12, lost: 1.1,
  /** A csípő süllyedése: mindig egy kicsi, hosszú lépésnél annyi, hogy a talp leérjen. */
  bend: 0.012, maxSink: 0.14, sinkRate: 22,
  /** A felkar lefelé és hátra: a pulóver ujja a képen kívül marad. */
  arm: { down: 0.6, back: 0.8 },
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
export const MENU = { camera: { x: 7.2, y: 1.4, z: 17.5 }, yawDeg: 40, pitchDeg: 3, horizontalFovDeg: 72 } as const;

/** Az ütközés rögzített, kis lépésekben fut, így nem lehet átugrani a falat. */
export const PHYSICS = {
  maxStep: 1 / 120, maxFrameDelta: 0.1, resolveIterations: 8, skin: 1e-4,
} as const;

export const INTERACT = {
  range: 2, minTargetSize: 0.12, targetMargin: 0.02,
  inspectDistance: 0.35, inspectZoomMin: 0.8, inspectZoomMax: 2, backgroundDim: 0.6,
} as const;

/** Nagyítás nyomva tartott jobb egérgombbal: ennyiszeres, és ennyi idő alatt ér oda (a lecsengés gyorsasága). A nézelődés ugyanennyivel lassul. */
export const ZOOM = { times: 3, follow: 12, still: 0.002 } as const;

export const INSPECT = {
  /** Radián képpontonként, illetve nagyítás görgőegységenként. */
  dragSpeed: 0.008, wheelSpeed: 0.0012,
  /** A fénykép hátlapja akkor elolvasott, ha ennyire szemből és ennyi ideig látszik. */
  readAngleDeg: 40, readTime: 0.8, /** Egy teleírt lapot ennyi ideig olvas, mielőtt megszólal. */ paperTime: 6,
  /** A becsukott napló és a boríték így fekszik a kézben: fokban, Y és Z körül. */
  tilt: { diary: [-16, 4], envelope: [5, -3], letter: [4, 1.5], hearing: [-4, -2] },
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
  { id: 'bath', name: 'Fürdő', x0: 9, x1: 12, z0: 0, z1: 4, accessible: true },
];

/**
 * A fürdő csempéje: 15 cm-es lapok, egész sorokkal. A falakon `height` magasságig ér, fölötte vakolat van.
 * A `partition` a mosdó és a zuhanyzó közötti alacsony fal.
 */
export const BATH_TILES = {
  room: 'bath', height: 2.1, trim: { height: 0.03, depth: 0.014, color: 0x4f6a5a },
  partition: { x0: 10.9, x1: 11.8, y0: 0, y1: 1.95, z0: 2.94, z1: 3.04 },
} as const;

export interface DoorDef {
  id: string; x: number; z: number;
  /** A fal iránya, amelyben az ajtó van. */
  wall: 'x' | 'z';
  width: number; height: number;
  /** A küszöb magassága, ha nem a ház földszintjén van. */
  y?: number;
  /** Merre van a szabad ég a fal síkjától; elhagyva a házhoz képest kifelé. */
  outside?: -1 | 1;
  state: 'closed' | 'ajar' | 'locked';
  /** A zsanér a nyílás kisebb vagy nagyobb koordinátájú szélén van. */
  hinge: 'min' | 'max';
  /** Merre nyílik: a falra merőleges tengely negatív vagy pozitív iránya. */
  swing: -1 | 1;
  /** Ennyivel áll a lap a fal közepétől a nyílás iránya felé. Vastag falban így nem fordul bele a bélésbe. */
  inset?: number;
}

export const DOOR = {
  thickness: 0.04, gap: 0.005, openAngleDeg: 90, ajarAngleDeg: 12, openTime: 0.8,
  handle: { height: 1.0, inset: 0.08, size: 0.1 },
  /** A bejárat ilyen mélyen a házban lévő játékos mögött csukódik be. */
  frontAutoCloseDepth: 1.55,
  /** Ennyire a küszöbtől álló szereplőre nem csukódik rá. */
  figureClearance: 1.6,
} as const;

export const DOORS: readonly DoorDef[] = [
  { id: 'front', x: 6, z: 9, wall: 'x', width: 1.0, height: 2.1, state: 'closed', hinge: 'max', swing: -1, inset: 0.18 },
  { id: 'hall-living', x: 5, z: 6.5, wall: 'z', width: 0.9, height: 2.05, state: 'ajar', hinge: 'max', swing: -1 },
  { id: 'hall-kitchen', x: 6, z: 4, wall: 'x', width: 0.9, height: 2.05, state: 'closed', hinge: 'min', swing: -1 },
  { id: 'hall-bedroom', x: 7, z: 6.5, wall: 'z', width: 0.9, height: 2.05, state: 'closed', hinge: 'max', swing: 1 },
  { id: 'kitchen-pantry', x: 5, z: 1.5, wall: 'z', width: 0.9, height: 2.05, state: 'closed', hinge: 'max', swing: 1 },
  { id: 'back', x: 7, z: 0, wall: 'x', width: 0.9, height: 2.05, state: 'locked', hinge: 'min', swing: 1 },
  { id: 'study', x: 1.5, z: 3, wall: 'x', width: 0.9, height: 2.05, state: 'locked', hinge: 'min', swing: -1 },
  { id: 'bath', x: 9, z: 2, wall: 'z', width: 0.9, height: 2.05, state: 'closed', hinge: 'min', swing: 1 },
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

/** A ház lábazaton áll: a padló a 0, a hó felszíne ennyivel lejjebb van. */
export const GROUND = { level: -0.34, plinth: { out: 0.05, color: 0xd8d2c6 } } as const;
/** Egyetlen széles lépcső, a bejáratnál. A teteje félúton van a hó és a padló közt; a két szélén megmaradt a hó. */
export const STEP = { x: 6, width: 2.6, depth: 0.62, slab: 0.06, nosing: 0.03, snow: { width: 0.62, height: 0.07 }, color: 0xe6e0d4, /** Ennyivel mellette nézi a hó megvilágítását, és ennyiszer erősebben: a függőleges lapokat a hold szemből éri. */ sample: 0.3, boost: 2.4 } as const;

/** Villanykapcsolók: a fal síkjában, a `yaw` irányba néznek (0 = dél, 90 = kelet). Az ajtó kilincs felőli oldalán vannak. */
export const SWITCH = { height: 1.2, size: [0.083, 0.115, 0.016] } as const;
export const SWITCHES = [
  { room: 'living', x: 4.94, z: 5.85, yaw: -90 },
  { room: 'hall', x: 5.25, z: 8.8, yaw: 180 },
  { room: 'kitchen', x: 6.68, z: 3.94, yaw: 180 },
  { room: 'bedroom', x: 7.06, z: 5.85, yaw: 90 },
  { room: 'pantry', x: 4.94, z: 0.84, yaw: -90 },
  { room: 'bath', x: 9.06, z: 2.65, yaw: 90 },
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

/** Az asztallap 0,76 m-en van, rajta a terítő; a teríték egy hajszállal a terítő fölött áll, hogy ne tűnjön át rajta. */
const TABLE_TOP = 0.7635;

export const PLACEMENTS = {
  fireplace: { x: 0.3, y: 0, z: 6.8 },
  table: { x: 2.6, y: 0, z: 5.0 },
  chairAntal: { x: 1.2, y: 0, z: 5.3 },
  photo: { x: 1.55, y: 0.01, z: 5.75 },
  chairDani: { x: 2.6, y: 0, z: 4.2 },
  chairThird: { x: 2.6, y: 0, z: 5.8 },
  radio: { x: 4.6, y: 0.9, z: 3.5 },
  familyPhoto: { x: 4.93, y: 1.55, z: 8.0 },
  cellarHook: { x: 4.92, y: 1.5, z: 0.6 },
  dresser: { x: 4.715, y: 0, z: 3.57 },
  armchair: { x: 0.77, y: 0, z: 8.2 },
  firewood: { x: 0.46, y: 0, z: 5.8 },
  settingDani: { x: 2.6, y: TABLE_TOP, z: 4.74 },
  settingThird: { x: 2.6, y: TABLE_TOP, z: 5.26 },
  settingAntal: { x: 1.95, y: TABLE_TOP, z: 5.0 },
  pot: { x: 3.15, y: TABLE_TOP, z: 5.0 },
  wallClock: { x: 3.6, y: 1.5, z: 3.135 },
  cabinetEast: { x: 8.3, y: 0, z: 0.5 },
  cabinetWest: { x: 5.7, y: 0, z: 0.5 },
  stove: { x: 8.63, y: 0, z: 3.2 },
  pantryShelf: { x: 3.245, y: 0, z: 1.6 },
  bed: { x: 11.29, y: 0, z: 5.08 },
  bedroomDresser: { x: 11.7, y: 0, z: 7.35 },
  bedroomArmchair: { x: 7.62, y: 0, z: 8.2 },
  washbasin: { x: 11.545, y: 0, z: 2.0 },
  bathroomMirror: { x: 11.789, y: 1.5, z: 2.0 },
  toilet: { x: 11.495, y: 0, z: 0.8 },
  showerTray: { x: 11.35, y: 0, z: 3.49 },
  showerHead: { x: 11.495, y: 1.5, z: 3.49 },
  washingMachine: { x: 10.4, y: 0, z: 0.65 },
  toiletPaperHolder: { x: 10.98, y: 0.74, z: 0.268 },
  towelRack: { x: 11.763, y: 1.3, z: 2.63 },
  coatRack: { x: 6.85, y: 1.7, z: 5.2 },
  /** A kabát közepe: a csuklyája takarja a fogast. */
  winterCoat: { x: 6.81, y: 1.28, z: 5.2 },
  /** Telefon az előszoba polcán; termosz és bögre a konyhai kisasztalon, Marci bácsi teszi le. */
  telephone: { x: 5.2, y: 0.9, z: 7.6 },
  thermos: { x: 7.27, y: 0.754, z: 3.62 }, mug: { x: 7.62, y: 0.754, z: 3.545 },
  cakePlate: { x: 7.47, y: 0.754, z: 3.72 },
  knockSource: { x: 4.0, y: -1.8, z: 1.5 },
} as const;

/**
 * A fürdő tükre vak: Dani arca nem látszhat benne, mert az a záró fordulat (SPEC 8.2). Foltos üveg, benne egy elmosódott alak.
 * A `depth` az üveg mélysége a keret hátától. A méret szélesség és magasság, a fej és a váll sugara méterben, az alak a szemhez képest.
 */
export const BATH_MIRROR = {
  size: [0.535, 0.617], depth: 0.0175, color: 0x8f9290, roughness: 0.34,
  head: [0.115, 0.155], shoulders: { drop: 0.47, radius: [0.27, 0.3] }, soft: 0.55, darkness: 0.86, tarnish: 0x2b241b,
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
  photo: [0.13, 0.09, 0.002], girlPhoto: [0.135, 0.18, 0.008], familyPhoto: [0.3, 0.22, 0.03], cellarHook: [0.4, 0.21, 0.04],
  letter: [0.21, 0.297, 0.001], hearing: [0.148, 0.21, 0.001], calendar: [0.27, 0.5, 0.004],
  envelope: [0.17, 0.115, 0.002], diary: [0.144, 0.2, 0.023],
} as const;

/** Papa papírjai: a levél a rádió, a lelet az éjjeliszekrényen fekvő könyv alól lóg ki, a naptár a konyha nyugati falán. `october`: a megjelölt napok. */
export const PAPERS = {
  letter: { x: 4.68, y: 0.9012, z: 3.72, yaw: -78 }, hearing: { x: 10.4, y: 0.6012, z: 4.36, yaw: 9 }, calendar: { x: 5.06, y: 1.52, z: 2.86, yaw: 90 },
  pixels: { letter: 768, hearing: 512, calendar: 1024 }, october: [19, 20, 23, 26, 27, 30, 31] as readonly number[],
} as const;

/** Saját geometriájú bútorok a hálóban, dél felé nézve. A hely az aljuk közepe. */
export const FURNITURE = {
  wardrobe: { x: 8.9, z: 4.36, size: [1.3, 2.0, 0.58] }, nightstand: { x: 10.46, z: 4.28, size: [0.44, 0.6, 0.38] },
  knobRadius: 0.014, tint: 0xffffff,
  /** A komód textúrájának felhasznált részei képpontban, 1536-os képen: festett lap, keretes betét, fiók, keskeny léc, barna fa. */
  atlas: {
    size: 1536, body: [475, 915, 465, 790], panel: [965, 1115, 805, 1145], drawer: [28, 350, 850, 975], rail: [930, 1268, 590, 645], wood: [565, 830, 885, 1295],
  },
} as const;
export const RUG = { x: 9.85, z: 5.95, size: [1.25, 1.85], thickness: 0.012 } as const;
/** Az ágy és a fotelek a fénytérképhez: a matrac és a támla külön, mert egy tömör doboz mögött fekete lenne a fal. */
export const BAKE_BED = { under: 0.25, mattress: 0.5, headboard: 0.08 } as const;
export const MATTRESS_MODELS = ['armchair'] as const;

/** A saját készítésű képek, szőttesek és a faerezet helye a közös képen: x, y, szélesség, magasság képpontban (render/wallArt.ts). */
export const ART_SIZE = 2048;
export const ART = {
  stag: [0, 0, 1024, 640], kilim: [1024, 0, 1024, 640],
  cloth: [0, 640, 704, 448], winter: [704, 640, 640, 448], lake: [1344, 640, 640, 448],
  stillLife: [0, 1088, 384, 448], church: [384, 1088, 384, 448], antal: [768, 1088, 320, 448], miner: [1088, 1088, 320, 448],
  wedding: [1408, 1088, 320, 448], girl: [1728, 1088, 320, 448],
  family: [0, 1536, 576, 420], mine: [576, 1536, 576, 420], sled: [1152, 1536, 448, 420], grain: [1600, 1536, 448, 420],
  plain: [0, 1984, 64, 64],
} as const satisfies Record<string, readonly [number, number, number, number]>;
export type ArtId = keyof typeof ART;

/** Antal két arcképe a falon, a mellszoborból. Dani felnőtt arca nem lehet a falon: az Imréé (SPEC 8.2). */
export const WALL_PORTRAITS = {
  looks: [
    { art: 'antal', jacket: 0x26262a, yawDeg: 14, tiltDeg: 0, helmet: false }, { art: 'miner', jacket: 0x55544f, yawDeg: -12, tiltDeg: -2, helmet: true },
  ],
  camera: { fovDeg: 21, y: -0.06, distance: 1.55 }, light: { x: -0.9, y: 0.9, z: 1.6, key: 2.6, fill: 0.7 },
} as const;

/**
 * Berendezés saját geometriából. A falra kerülők helye a fal síkjának pontja, a `yaw` irányba néznek
 * (0 = dél, 90 = kelet), az `y` a közepük. A képek mérete a keret nélkül értendő.
 */
export const DECOR = {
  pictures: [
    { room: 'living', art: 'winter', x: 2.56, y: 1.72, z: 3.06, yaw: 0, w: 0.54, h: 0.38, frame: 'gold' },
    { room: 'living', art: 'miner', x: 3.13, y: 1.68, z: 3.06, yaw: 0, w: 0.2, h: 0.28, frame: 'dark' },
    { room: 'living', art: 'lake', x: 0.2, y: 1.86, z: 6.8, yaw: 90, w: 0.84, h: 0.58, frame: 'gold' },
    { room: 'living', art: 'church', x: 0.2, y: 1.68, z: 5.3, yaw: 90, w: 0.36, h: 0.42, frame: 'dark' },
    { room: 'living', art: 'family', x: 0.2, y: 1.7, z: 8.1, yaw: 90, w: 0.38, h: 0.277, frame: 'dark' },
    { room: 'hall', art: 'mine', x: 5.06, y: 1.62, z: 7.6, yaw: 90, w: 0.44, h: 0.32, frame: 'dark' },
    { room: 'hall', art: 'sled', x: 6.94, y: 1.62, z: 7.7, yaw: -90, w: 0.3, h: 0.28, frame: 'dark' },
    { room: 'kitchen', art: 'stillLife', x: 7.65, y: 1.55, z: 3.94, yaw: 180, w: 0.36, h: 0.42, frame: 'light' },
    { room: 'bedroom', art: 'wedding', x: 7.06, y: 1.62, z: 7.5, yaw: 90, w: 0.26, h: 0.364, frame: 'dark' },
    { room: 'bedroom', art: 'family', x: 7.06, y: 1.62, z: 8.05, yaw: 90, w: 0.42, h: 0.306, frame: 'dark' },
    { room: 'bedroom', art: 'antal', x: 11.8, y: 1.66, z: 7.35, yaw: -90, w: 0.29, h: 0.406, frame: 'dark' },
    { room: 'bedroom', art: 'girl', x: 11.8, y: 1.6, z: 6.85, yaw: -90, w: 0.2, h: 0.28, frame: 'light' },
    { room: 'bedroom', art: 'sled', x: 10.05, y: 1.6, z: 4.06, yaw: 0, w: 0.24, h: 0.225, frame: 'dark' },
    { room: 'bedroom', art: 'miner', x: 10.46, y: 1.66, z: 4.06, yaw: 0, w: 0.2, h: 0.28, frame: 'light' },
  ],
  frame: { width: 0.035, depth: 0.024, mat: 0.022 },
  hangings: [
    { room: 'living', art: 'kilim', x: 4.94, y: 1.62, z: 4.92, yaw: -90, w: 1.46, h: 0.92, fringe: true },
    { room: 'bedroom', art: 'stag', x: 11.8, y: 1.5, z: 5.08, yaw: -90, w: 1.7, h: 1.06, fringe: true },
    { room: 'kitchen', art: 'cloth', x: 8.94, y: 1.4, z: 3.2, yaw: -90, w: 0.8, h: 0.5, fringe: false },
  ],
  bookcases: [
    { room: 'living', x: 0.2, z: 3.98, yaw: 90, w: 1.2, h: 1.95, d: 0.28, shelves: 5 },
    { room: 'bedroom', x: 7.06, z: 4.82, yaw: 90, w: 1.0, h: 1.72, d: 0.27, shelves: 4 },
  ],
  /** Tányéros falipolcok a konyhaszekrények fölött. */
  plateRacks: [{ room: 'kitchen', x: 5.72, y: 1.36, z: 0.2, yaw: 0, w: 1.12, h: 0.66, d: 0.17 }, { room: 'kitchen', x: 8.28, y: 1.36, z: 0.2, yaw: 0, w: 1.12, h: 0.66, d: 0.17 }],
  plants: [
    { room: 'living', kind: 'rubber', x: 4.7, y: 0, z: 7.42, size: 1.45, solid: true },
    { room: 'living', kind: 'ivy', x: 0.36, y: 1.95, z: 4.36, size: 0.7, solid: false },
    { room: 'hall', kind: 'snake', x: 6.74, y: 0, z: 8.58, size: 0.85, solid: true },
    { room: 'kitchen', kind: 'geranium', x: 8.72, y: 0.9, z: 0.42, size: 0.34, solid: false },
    { room: 'bedroom', kind: 'geranium', x: 8.98, y: 0.46, z: 8.62, size: 0.4, solid: false },
    { room: 'bedroom', kind: 'snake', x: 9.36, y: 0.46, z: 8.63, size: 0.5, solid: false },
    { room: 'bedroom', kind: 'fern', x: 9.76, y: 0.46, z: 8.6, size: 0.42, solid: false },
    { room: 'bedroom', kind: 'poinsettia', x: 10.12, y: 0.46, z: 8.62, size: 0.42, solid: false },
    { room: 'bedroom', kind: 'fern', x: 11.62, y: 0.9, z: 7.02, size: 0.34, solid: false },
    { room: 'bath', kind: 'snake', x: 9.36, y: 0, z: 3.62, size: 0.85, solid: true },
    { room: 'bath', kind: 'ivy', x: 9.23, y: 1.75, z: 0.52, size: 0.6, solid: false },
    { room: 'bath', kind: 'fern', x: 11.42, y: 1.72, z: 0.6, size: 0.46, solid: false, hanging: true },
  ],
  /** Virágtartó pad a háló ablaka alatt. */
  bench: { room: 'bedroom', x: 9.55, z: 8.8, yaw: 180, w: 1.5, h: 0.46, d: 0.32 },
  table: { room: 'kitchen', x: 7.65, z: 3.94, yaw: 180, w: 0.9, h: 0.75, d: 0.5 },
  mantel: { room: 'living', x: 0.2, y: 1.2, z: 6.8, yaw: 90 },
  dresserTop: { room: 'bedroom', x: 11.8, y: 0.9, z: 7.35, yaw: -90 },
  nightstandTop: { room: 'bedroom', x: 10.46, y: 0.6, z: 4.09, yaw: 0 },
  counter: { room: 'kitchen', x: 5.7, y: 0.9, z: 0.2, yaw: 0 }, stoveTop: { room: 'kitchen', x: 8.94, y: 0.9, z: 3.2, yaw: -90 },
  /** A telefon fali polca. */
  phoneShelf: { room: 'hall', x: 5.06, y: 0.87, z: 7.6, yaw: 90, w: 0.52, h: 0.03, d: 0.29, lip: 0.05 },
  /** Üres süteményestál a konyhai kisasztalon. */
  cakePlate: { radius: 0.13 },
  /** Csengőgomb a bejárat mellett, kívül. */
  bell: { x: 6.74, y: 1.28, z: 9.2, yaw: 0 },
  runner: { room: 'hall', x: 6, z: 6.4, w: 0.8, d: 2.6 },
  /** A kamrapolc deszkáinak teteje a modellből mérve. */
  pantryShelf: { room: 'pantry', x: 3.07, z: 1.6, yaw: 90, w: 1.06, d: 0.3, boards: [0.35, 0.6, 0.86, 1.12, 1.37, 1.63, 1.9] },
  /** Füstölt áru rúdon, a déli fal előtt, alatta ládák, hogy ne lehessen belesétálni. */
  smokedRod: { room: 'pantry', x: 4, y: 2.24, z: 2.94, yaw: 180, w: 1.86, out: 0.24 },
  /** Fali kulcstartó a kamra keleti falán: ennyi szög, ekkora közzel; az `empty` üres, az a pincekulcs helye. */
  keyRack: { room: 'pantry', x: 4.94, y: 1.5, z: 0.6, yaw: -90, w: 0.38, h: 0.17, nails: 5, step: 0.07, empty: 2 },
  crates: { room: 'pantry', x: 3.88, z: 2.94, yaw: 180, w: 1.5, h: 0.36, d: 0.46 },
  paprika: { room: 'kitchen', x: 8.94, y: 1.95, z: 1.16, yaw: -90 },
  /** A fürdő: polc a nyitott ajtó mögött, bojler a mosógép fölött, radiátor és szennyeskosár a déli falnál. */
  bathShelf: { room: 'bath', x: 9.06, z: 0.75, yaw: 90, w: 0.9, h: 1.75, d: 0.32, shelves: 5, base: 0.12, board: 0.024,
    /** WC-papír tekercsek: deszka, hely a polc mentén, magasság a deszka fölött, távolság a faltól. */
    rolls: [
      ...[[-0.055, 0.136], [0.055, 0.136], [0, 0.226]].map(([x, out]) => ({ board: 0, x: -0.2 + x!, y: 0.09, out: out! })),
      ...[0, 1, 2, 3].map((i) => ({ board: 1, x: -0.33 + i * 0.112, y: 0.001, out: 0.15 })),
      ...[0, 1, 2].map((i) => ({ board: 1, x: -0.274 + i * 0.112, y: 0.096, out: 0.15 })),
    ],
  },
  boiler: { room: 'bath', x: 10.4, y: 1.3, z: 0.2, yaw: 0, radius: 0.21, h: 0.82, out: 0.24, pipe: 0.5 },
  radiator: { room: 'bath', x: 10.02, z: 3.94, yaw: 180, w: 0.62, h: 0.62, d: 0.14, foot: 0.1 },
  hamper: { room: 'bath', x: 9.76, z: 0.44, yaw: 20, r: 0.17, h: 0.44 },
  brush: { x: 11.68, z: 1.22, yaw: 0 }, cup: { x: 11.71, y: 0.85, z: 2.2, yaw: -90 },
  mat: { x: 10.95, z: 2.0, yaw: 90, w: 0.8, d: 0.5 },
  tree: { room: 'bedroom', x: 11.17, z: 8.2, corner: { x1: 11.785, z1: 8.785 }, radius: 0.56, height: 2.05, stand: 0.3, solid: 0.32, bulbs: 84, balls: 58, sweets: 26, straws: 16, glow: 0.013 },
} as const;
export type PlantKind = (typeof DECOR.plants)[number]['kind'];

export const ZONES = {
  /** A ház mögötti sáv szélessége, ahol Dani észreveszi az érintetlen havat. */
  behindHouseDepth: 5,
} as const;

/** Az 1994-es karácsony tárgyai. Az üres teríték ugyanott van, ahol ma a harmadik. */
export const PAST_1994 = {
  tree: { x: 3.7, z: 3.62, radius: 0.5, height: 2.1, trunk: 0.25, tiers: 4, lights: 34 },
  settings: { north: { x: 2.6, y: TABLE_TOP, z: 4.74 }, west: { x: 1.95, y: TABLE_TOP, z: 5.0 }, east: { x: 3.25, y: TABLE_TOP, z: 5.0 } },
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
  /** A talaj ennyivel nyúlik a határon túlra, a ködbe. */
  groundMargin: 45,
} as const;

/** Az utca a kapu előtt, kelet–nyugati irányban. `walk`: eddig lehet elmenni rajta. */
export const STREET = {
  walk: { x0: -30, x1: 25 }, extent: { x0: -62, x1: 66, z0: 27.06, z1: 70 },
  sidewalk: { z0: 27.35, z1: 29.55 }, road: { z0: 30.6, z1: 35.8, ruts: [32.3, 33.9] },
  /** Eltúrt hó az úttest két szélén; a nyílásokon le lehet lépni az útra. */
  ridge: { north: 30.1, south: 36.3, width: 0.42, height: 0.42, thickness: 0.8 }, ridgeGaps: [-14, 14.5], gapWidth: 1.9,
  drift: { height: 1.05, width: 1.5 }, southFence: 39.2, cell: 0.2,
} as const;

/** Közvilágítás: oszlop a túrásban, karos lámpa az út fölött. */
export const STREET_LAMPS = [{ x: -47 }, { x: -22 }, { x: -3.5 }, { x: 15.5 }, { x: 36 }].map((l) => ({ ...l, z: 30.15 }));
export const STREET_LAMP = {
  pole: 7.4, radius: 0.13, arm: 1.1, height: 5.7, color: 0xffa95c, intensity: 17, range: 15,
  halo: { size: 5.5, strength: 0.34 }, cone: { radius: 3.1, strength: 0.06 }, cable: { radius: 0.013, sag: 0.55, drop: [0.15, 0.55] },
} as const;

export interface VillageHouse {
  /** A homlokzat közepe; az északi sor délre, a déli északra néz. */
  x: number; z: number; side: 'north' | 'south';
  roof: 'gable' | 'tent'; width: number; depth: number; wall: number; trim: number;
  /** Az utcai ablakok közül melyik világít. */
  lit: readonly boolean[]; smoke: boolean; extra?: 'bench' | 'logs' | 'tree' | 'snowman';
}
export const VILLAGE_HOUSES: readonly VillageHouse[] = [
  { x: -18, z: 22.5, side: 'north', roof: 'gable', width: 7, depth: 13, wall: 0xc9b27c, trim: 0x5b4632, lit: [true, true], smoke: true, extra: 'bench' },
  { x: -34, z: 21, side: 'north', roof: 'tent', width: 10, depth: 9, wall: 0x9fae96, trim: 0xd6d0c2, lit: [false, true, false], smoke: false },
  { x: 30, z: 22, side: 'north', roof: 'tent', width: 10, depth: 9.5, wall: 0xb7a79a, trim: 0x6a4a34, lit: [true, false, true], smoke: true, extra: 'logs' },
  { x: 46, z: 22.5, side: 'north', roof: 'gable', width: 7, depth: 12, wall: 0xbfb9a8, trim: 0x44543f, lit: [true, false], smoke: false },
  { x: -43, z: 43.5, side: 'south', roof: 'gable', width: 7.2, depth: 12, wall: 0xc2bba6, trim: 0x4a3a2c, lit: [false, true], smoke: true },
  { x: -26, z: 44, side: 'south', roof: 'tent', width: 10.5, depth: 9, wall: 0xb99a78, trim: 0x50402f, lit: [true, true, false], smoke: true, extra: 'snowman' },
  { x: -9, z: 43, side: 'south', roof: 'gable', width: 7, depth: 13, wall: 0xb8c0bd, trim: 0x37506a, lit: [false, false], smoke: false, extra: 'bench' },
  { x: 12, z: 43.8, side: 'south', roof: 'tent', width: 10, depth: 9.5, wall: 0xc7a98c, trim: 0x553a2a, lit: [true, false, true], smoke: true, extra: 'tree' },
  { x: 25, z: 43, side: 'south', roof: 'gable', width: 7.4, depth: 12, wall: 0xa9ab8c, trim: 0x5a4a38, lit: [true, true], smoke: true, extra: 'logs' },
  { x: 43, z: 44, side: 'south', roof: 'tent', width: 10, depth: 9, wall: 0xb5a690, trim: 0x4c3b2d, lit: [false, true, true], smoke: false },
];
export const VILLAGE = {
  wallHeight: 2.95, plinth: 0.55, overhang: 0.5, rise: { gable: 0.44, tent: 0.3 }, roofThickness: 0.16, snow: 0.2,
  window: { width: 1.15, height: 1.35, sill: 1.05, trim: 0.11 }, door: { width: 0.95, height: 2.05 },
  icicles: { spacing: 0.17, min: 0.06, max: 0.34, radius: 0.014 }, glow: 1.5,
  smoke: { scale: 0.85 },
} as const;

/** Fák: `kind` szerint lombhullató (csupasz) vagy lucfenyő. A bejárható helyen lévő törzs megállít. */
export const TREES: readonly { x: number; z: number; kind: 'bare' | 'spruce'; scale: number }[] = [
  { x: 15.2, z: 19.5, kind: 'bare', scale: 1.05 }, { x: -5.6, z: 15.5, kind: 'bare', scale: 0.85 },
  { x: 18.6, z: 5, kind: 'spruce', scale: 1 }, { x: 19.2, z: 11, kind: 'spruce', scale: 0.72 }, { x: -7.2, z: -5.5, kind: 'spruce', scale: 1.1 },
  { x: -11.8, z: 23.5, kind: 'bare', scale: 0.9 }, { x: -25.5, z: 23, kind: 'spruce', scale: 0.95 }, { x: 23.2, z: 24, kind: 'bare', scale: 1 },
  { x: 38, z: 23, kind: 'spruce', scale: 1.05 }, { x: -42, z: 24, kind: 'bare', scale: 1.1 }, { x: -12, z: 8, kind: 'spruce', scale: 1.25 },
  { x: 23.5, z: 8, kind: 'bare', scale: 1.15 }, { x: -13, z: -9, kind: 'bare', scale: 1.2 }, { x: 8, z: -13, kind: 'spruce', scale: 1.3 },
  { x: 14, z: -12, kind: 'bare', scale: 1.1 }, { x: 1, z: -14, kind: 'bare', scale: 1 }, { x: -17.5, z: 41.5, kind: 'bare', scale: 1.05 },
  { x: -1, z: 41.4, kind: 'spruce', scale: 0.9 }, { x: 19.3, z: 41.5, kind: 'bare', scale: 1.1 }, { x: 33.5, z: 42, kind: 'spruce', scale: 1.1 },
  { x: -35, z: 42, kind: 'spruce', scale: 1 }, { x: -51, z: 41, kind: 'bare', scale: 1.1 }, { x: 52, z: 42, kind: 'bare', scale: 1 },
  // Gyümölcsfák és fiatal fenyők az udvarban.
  { x: 1, z: 15.8, kind: 'bare', scale: 0.62 }, { x: -1.6, z: 20.6, kind: 'bare', scale: 0.7 }, { x: -6.2, z: 22.8, kind: 'bare', scale: 0.8 },
  { x: 10.6, z: 21.8, kind: 'bare', scale: 0.72 }, { x: 17.2, z: 24.2, kind: 'bare', scale: 0.85 },
  { x: 16.8, z: -4.6, kind: 'spruce', scale: 0.9 }, { x: -7.2, z: 11.4, kind: 'spruce', scale: 0.55 }, { x: 15.4, z: 12.8, kind: 'spruce', scale: 0.42 },
];
export const TREE = {
  bare: { height: 7.5, radius: 0.19, variants: 3, /** Oldalágak száma szintenként. */ children: [9, 7, 5, 3], segments: [9, 6, 4, 2, 1], sides: [10, 7, 4, 3, 3] },
  /** A bányaüzem körüli fák: mindig sötétben, legalább hat méterről látszanak, ezért ritkábbak. */
  sparse: { height: 7.5, radius: 0.19, children: [8, 6, 4, 2], segments: [7, 4, 2, 1, 1], sides: [7, 5, 3, 3, 3] },
  spruce: { height: 9, radius: 2.3, whorls: 27, trunk: 0.15, variants: 2 }, collider: 0.22,
} as const;

/** Kinti köd (1/m, szín), és a füstös levegő a házban. */
export const FOG = {
  density: 0.036, color: 0x1f2937,
  haze: { density: 0.075, color: [0.014, 0.0105, 0.008], fire: [0.5, 0.21, 0.07], reach: 0.9, drift: 0.05 },
  /** Látható fénykúp az étkezőlámpa alatt. */
  shaft: { top: 0.16, bottom: 1.1, length: 1.45, strength: 0.09 },
} as const;

/** Hány méter fér egy felületi textúrára. */
export const SURFACES = { floor: 2, plaster: 2.5, tile: 1.6, walltile: 1.2, snow: 3, wood: 1, brick: 1, rug: 1, bark: 0.8, timber: 1.2, planks: 2, linen: 0.7, iron: 0.4, card: 0.6, leather: 0.4, rock: 1.6, mud: 1.6 } as const;

/** Beégetett fény (tools/bake_lightmaps.py). A `range` a képen tárolható legnagyobb érték. */
export const LIGHTMAP = {
  size: 2048, padding: 4, range: 2, groundMargin: 3,
  /** Alapréteg (hold, ég, tűz) és lámpánként egy: `textures/lightmap_<név>_<réteg>.webp`. Az udvarra csak az ablakos szobák világítanak ki. */
  layers: { house: ['base', 'living', 'kitchen', 'hall', 'bedroom', 'pantry', 'bath'], ground: ['base', 'living', 'bedroom'], attic: ['base'], cellar: ['base'] },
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
    { room: 'bedroom', x: 9.6, y: 2.35, z: 6.4, intensity: 9 },
    { room: 'pantry', x: 4, y: 2.35, z: 1.6, intensity: 1.3 },
    /** Fali lámpa a fürdő tükre fölött: a fényforrás jóval a búra előtt van, különben kiégne mögötte a fal. */
    { room: 'bath', x: 11.2, y: 2.1, z: 2.0, intensity: 2.6 },
  ],
  /** A karácsonyfa égősora a hálóban. Mindig ég, az alaprétegen van. */
  tree: { room: 'bedroom', x: 11.0, y: 1.05, z: 7.95, color: 0xffa552, intensity: 0.9 },
  /** A mennyezeti izzó közvetlen fénye a bútorokon: a fénytérkép csak a falakat világítja. `near`: ennél közelebb már nem erősebb. */
  bulb: { strength: 1, near: 0.6 },
  /** A fali lámpa helye a falon, a háta közepe. */
  wall: { room: 'bath', x: 11.8, y: 2.02, z: 2.0, yaw: -90, glow: 2.2 },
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
/** A kép szélének sötétedése; `choke`: amikor a füstben elfogy a levegő. */
export const VIGNETTE = { darkness: 0.45, offset: 0.3, choke: { darkness: 1.15, offset: 0.62 } } as const;

/** Szobánként a környezet tükröződése, és a kinti éjszakai ég. */
export const PROBES = {
  /** A mennyezeti lámpás szobák tárgyai: a visszavert fény. Az izzó közvetlen fényét a `world/bulbs.ts` adja hozzá. */
  ceilingLampIntensity: 1.5,
  height: 1.55, size: 128, blur: 0.02, moonRadius: 1.6, moonGlow: 14, snowGlow: 0x8c9dbd, surfaceIntensity: 0.25, propIntensity: 1.5,
} as const;

export const FIRE = {
  /** Kormos hátlap a lángok mögött. */
  soot: { width: 0.72, height: 0.55, color: 0x0d0805 },
  flicker: 0.15, width: 0.62, height: 0.5, depth: 0.2, forward: 0.1, base: 0.1, brightness: 1,
  /** Fahasábok: vastagság, hossz, hely a tűztér közepétől, dőlés (vízszintes és függőleges). */
  logs: [
    { radius: 0.042, length: 0.46, x: -0.045, y: 0.045, z: 0, turn: 0.05, tilt: 0 }, { radius: 0.038, length: 0.44, x: 0.045, y: 0.042, z: 0.01, turn: -0.07, tilt: 0 },
    { radius: 0.036, length: 0.36, x: 0, y: 0.115, z: -0.05, turn: 0.28, tilt: 0.12 }, { radius: 0.03, length: 0.3, x: 0.005, y: 0.125, z: 0.08, turn: -0.3, tilt: -0.3 },
  ],
  embers: { width: 0.5, height: 0.035, depth: 0.19 },
  sparks: { count: 22, size: 0.0045, rise: 0.5, spread: 0.2, life: 1.3 },
  /** A lángok sebessége, ha a játékos csökkentett villódzást kért. */
  calmSpeed: 0.3,
  /** Az utójátékban a nappali ablakán visszatükröződő tűz. */
  reflection: { size: 0.75, offset: 0.476, height: 1.15, opacity: 0.22, fadeTime: 4 },
} as const;

export const STEAM = { layers: 3, width: 0.13, height: 0.3, opacity: 0.1 } as const;

/** Kéményfüst: szélesség, magasság és a szél sodrása méterben. */
export const SMOKE = { width: 2.6, height: 5.5, lean: 2.2, lift: 0.02, opacity: 0.6, color: [0.05, 0.057, 0.072] } as const;

export const SNOWFALL = { count: 26000, box: 22, speed: 1.25, wind: 0.85, drift: 0.4, size: 0.032, opacity: 0.95 } as const;

/** Talpméret: hossz és szélesség. Az érkezőé 43-as, Danié 41-es. */
export const FOOTPRINTS = {
  /**
   * Mindenkinek saját talpa van: a mérete (hossz, szélesség) és a mintája (`public/textures/<minta>_{color,normal}.webp`) is eltér.
   * Csak a délutáni látogató nyoma egyezik Marci bácsiéval, mert az is az övé.
   */
  soles: {
    /** `pair`: a jobb és a bal láb képe egymás mellett van a textúrában, mert a bal sarok csorba. */
    marci: { size: [0.3, 0.115], texture: 'footprint', pair: true }, dani: { size: [0.262, 0.1], texture: 'footprint_dani', pair: false },
    /** Városi félcipő: keskeny, sima talp, külön sarok. */
    gabor: { size: [0.29, 0.1], texture: 'footprint_gabor', pair: false },
  },
  opacity: 0.9, lift: 0.006, spread: 0.1, /** A textúra ennyivel nagyobb a talpnál. */ margin: [1.25, 1.6],
} as const;

/** Nyommérés: a kamera a nyom fölé kerül, a játékos a lécet a sarokhoz tolja. Távolság méterben, idő másodpercben. */
export const MEASURE = {
  camera: { height: 0.6, verticalFovDeg: 42 }, lowerTime: 0.9,
  /** Ennyire a saroktól indul a léc, eddig tolható, és ilyen közelről áll a helyére. */
  start: 0.075, reach: 0.12, snap: 0.005, settleTime: 0.15,
  /** Egérrel (méter képpontonként) és az A, D billentyűkkel (méter másodpercenként). */
  mouseSpeed: 0.00022, keySpeed: 0.07,
  readTime: 1.8, fadeTime: 0.6, compareTime: 4,
  /** Milyen messze lehet a nézett pont a nyom közepétől. */
  pick: 0.3,
  /** A léc a nyom mellett fekszik; az összevetésnél a másik nyom a túloldalán jelenik meg. A képek mérete képpontban, centinként. */
  ruler: { size: [0.4, 0.034, 0.003], beside: 0.105, color: 0xe9e7df, /** A hold fénye a fehér lécen: a hó fényét a fénytérkép adja, a lécét ez. */ glow: 0x8fa3c4, glowLevel: 0.22, ink: '#23211f', pixelsPerCm: 48, digits: { small: 0.6, large: 1.05 } }, ghost: 0.155,
} as const;
export type SoleId = keyof typeof FOOTPRINTS.soles;
/** Az álarcos szénporos nyomai a házban: ugyanaz a csizma, mint a hóban. A talpáról `over` lépés alatt kopik le a por `worn`-ig. */
export const COAL_PRINTS = { sole: 'marci', texture: 'footprint_coal', color: 0x0a0908, max: 700, /** Ennyi hely marad a körút után a két megállóhelynek. */ reserve: 60, opacity: 1, worn: 0.68, over: 60, /** A szőnyegek fölött. */ lift: 0.016, /** Az első lépés a pinceajtó küszöbén. */ from: { x: 4, z: -0.25 },
  /** Ahol az álarcos sokáig állt. `via`: ha a körútja nem ért el idáig, innen vezetnek oda a nyomai; `near`: ennyin belüli lépés után nem kell odavezetni;
   *  `feet`: a párok eltolása (oldalra, előre) és elfordulása fokban, ahogy egyik lábáról a másikra állt; `reach`: a célfelület fele. */
  stands: {
    coalGirl: { at: { x: 8.72, z: 5.2 }, face: { x: 11.8, z: 6.85 }, via: { x: 7.4, z: 6.55 }, feet: [[0, 0, 0], [0.03, -0.05, 7], [-0.04, 0.03, -9], [0.02, 0.06, 4]] },
    coalFront: { at: { x: 5.55, z: 8.1 }, face: { x: 6, z: 9.6 }, via: { x: 5.9, z: 6.5 }, feet: [[0, 0.12, 0], [0.03, 0.06, -6], [0.12, -0.2, 160]] },
  },
  near: 0.7, reach: 0.3, eye: 0.05, /** Állás közben ennyi másodpercenként lép egyet helyben. */ shift: 1.6, still: 0.2,
} as const;

/** Hó a kerítésen: sapka a léceken és az oszlopokon, csík a tartókon, hófúvás a tövében. */
export const FENCE_SNOW = {
  cap: 0.08, over: 0.014, rail: 0.05, post: 0.09, postSize: 0.13, postEvery: 2.6,
  drift: { height: 0.17, width: 0.6, step: 0.5, cells: 8 },
} as const;
/** Az udvar tárgyai. A melléképület a nyugati kerítésnek támaszkodik, a helye a hátsó bal sarka; a többié a közepük. A magasság a hótól számít. */
export const YARD_OBJECTS = {
  shed: { x: -8.95, z: 4.6, width: 4.1, depth: 2.6, back: 2.75, front: 2.05, room: 2.2, over: 0.35, snow: 0.2 },
  bench: { x: 2.4, z: 14.6, yaw: 90, length: 1.7, depth: 0.55, height: 0.95 },
  /** Üres szög a fásszín hátfalán: itt lógott Antal bányászlámpája, a helyén világosabb a fa. A `stack` a farakás mélysége és teteje. */
  nail: { height: 1.66, patch: [0.17, 0.2], brighter: 5 }, stack: { depth: 1.8, height: 1.2 },
  well: { x: 12.6, z: 17.6, yaw: -20, radius: 0.55, wall: 0.13, height: 0.85, post: 2.05, size: 1.5, lid: 0.05 },
  block: { x: -4.1, z: 8.8, size: 0.6, height: 0.5 },
  feeder: { x: 9.6, z: 13.4, yaw: 25, size: 0.2, height: 1.9 },
  /** Nyílt pont az udvaron: a tárgyak hava ennek a fényét kapja. */
  openSnow: [-3, 13],
  /** Az álló lapokat a hold meredekebben éri, mint a havat. A `dark` a holdtól elforduló lap, a `covered` a fásszín belsejének szorzója. */
  moonBoost: 7, moonShade: { dark: 0.4, covered: 0.55 },
} as const;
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
  /** Ennyi csend kell az utolsó felirat után. */
  cooldownAfterTalk: 1.5,
  hintSay: 90, hintSound: 180, hintNotebook: 300,
} as const;

/** A 2. fejezet ideje (másodperc) és helyei (docs/SPEC-2.md 4. és 8. fejezet). */
export const CHAPTER2 = {
  /** Dani a nappali ablakánál áll, ahogy az 1. fejezet véget ért. A kép ennyi idő alatt nyílik fel, közben elteszi a fényképet. */
  start: { x: 2.95, z: 8.0, yawDeg: 187 }, open: { hold: 0.8, fade: 2.6, photoDown: 2.4, photoTime: 1.3 }, callLine: 5.5,
  /** A hívás: ennyi ideig tárcsáz. */
  dial: 5.2,
  /** A hívás után ennyivel indul el Marci bácsi az utcán; nagyjából 40 mp alatt ér az ajtóhoz. Kint ilyen közelről szólítja meg a játékost. */
  approachAt: 20, meet: 2.8,
  ringEvery: 40, callInAfter: 120,
  hintSay: 90, hintNotebook: 180,
  /** Marci bácsi: az ajtóban, a konyhaasztalnál, a kamra ajtaja mellett, és a keresés elején az udvaron. */
  door: { x: 6, z: 9.62 }, stare: 3,
  /** Innen jön: a szomszéd felől az utcán, be a kapun, kissé a délutáni nyomok mellett. */
  fromGate: [{ x: 20, z: 28.7 }, { x: 7.2, z: 28.7 }, { x: 6.35, z: 27.6 }, { x: 6.45, z: 26 }, { x: 7.0, z: 20 }, { x: 6.75, z: 13.5 }, { x: 6, z: 9.62 }],
  toTable: [{ x: 6, z: 8.3 }, { x: 6.05, z: 4.6 }, { x: 6.15, z: 3.1 }, { x: 7.45, z: 2.95 }], table: { x: 7.45, y: 0.75, z: 3.7 }, pour: { cup: 1.5, done: 2.6 },
  toPost: [{ x: 6.4, z: 2.75 }, { x: 5.55, z: 2.6 }],
  toYard: [{ x: 6.15, z: 3.1 }, { x: 6.05, z: 4.6 }, { x: 6, z: 8.3 }, { x: 6, z: 9.62 }, { x: 5.2, z: 12.2 }],
  /** Keresés: a fásszín elé, a nyílása mellé, onnan a kúthoz. Ezeken a helyeken várja meg a játékost. */
  toShed: [{ x: -2.4, z: 11.2 }, { x: -5.2, z: 10.2 }, { x: -7.1, z: 8.4 }],
  toWell: [{ x: -5.2, z: 10.2 }, { x: -1.5, z: 11.6 }, { x: 5, z: 12.7 }, { x: 8.4, z: 15.8 }, { x: 10.6, z: 18.9 }, { x: 11.7, z: 19.4 }],
  /** Ilyen közelről szól a játékoshoz; ha az a nyom után ennyi ideig nincs a közelében, szó nélkül továbbmegy. Távolabbról feléje emeli a lámpát. */
  search: { near: 7, patience: 12, beckon: 5, raise: 0.8 },
  /** Ajtót nyit maga előtt ilyen közelről, és addig áll, amíg az ennyire ki nem nyílt. */
  doorReach: 1.5, doorAside: 0.6, doorOpen: 0.75,
  /** Becsukja maga mögött a bejáratot, ha ennyire bent van. */
  shutBehind: 7.6,
  /** Marci bácsi mellett Dani kabát nélkül eddig mehet a bejáratnál; ennyi idő után szól rá újra. */
  coat: { line: 8.7, again: 5 },
  /** Beszélni ilyen közelről lehet vele; a karbid szaga ennyi idő után tűnik fel. */
  talkRange: 2.6, figure: { radius: 0.34, height: 1.85 }, smell: { distance: 1.5, time: 3 },
  stepRate: 0.88,
} as const;

/**
 * A padlás (docs/SPEC-3.md 3.2). A ház alaprajzával azonos méretű, és a födém fölött, a tető alatt áll; a nyíláson át a két szint egymásra lát.
 * A helyek a ház alaprajza szerint, a magasságok a padlás padlójától értendők; a `half` a gerinctől az ereszig mért távolság.
 */
export const ATTIC = {
  ridge: 2.6, half: 4.7,
  /** Eddig lehet a gerinctől kétoldalt elmenni; a szelemen alatt és az eresz felé Dani magától összehúzza magát. */
  limit: 2.35, clearance: 0.22, purlin: { off: 1.8, size: 0.14, from: 1.4, headroom: 1.24 }, minEye: 0.9,
  /** A bárdolt gerendák egyenetlensége, méterben; a pókhálók átlátszósága és lengése. */
  worn: 0.008, webs: { opacity: 0.75, sway: 0.012 },
  rafter: { every: 0.92, width: 0.09, depth: 0.13 }, collar: { y: 2.02, height: 0.12 }, posts: [3.9, 8.1],
  hatch: { x0: 5.65, x1: 6.35, z0: 4.5, z1: 5.6 },
  chimney: { x0: 0.3, x1: 1.0, z0: 6.45, z1: 7.15 }, smoker: { x0: 1.0, x1: 2.0, z0: 5.3, z1: 7.15, height: 1.5 },
  window: { z: 4.5, y: 1.35, width: 0.56, height: 0.66 },
  /** Lebegő por: szemcsék egy `box` méteres kockában a néző körül; és a pára, amelyben látszik a fény útja. */
  motes: { count: 3600, box: 5, size: 0.0032, level: 0.15, drift: 0.32 }, haze: { steps: 6, reach: 7, density: 0.0011, moon: 24, hall: 3 },
  /** Letöltött modellek: a hely, a fordulat, és hogy neki lehet-e menni; a `tone` sötétíti, a `lean` oldalra dönti, a `matte` elveszi a fényét. A próbababa az ablak előtt áll, a feljárótól nézve sötét alaknak látszik. */
  models: {
    sewingMachine: { x: 11.66, y: 0, z: 4.5, yaw: -90, solid: true }, dressForm: { x: 9.7, y: 0, z: 3.95, yaw: -70, solid: true, tone: 0.2, matte: true },
    rockingHorse: { x: 8.65, y: 0, z: 2.62, yaw: -68, solid: true }, gramophone: { x: 9.72, y: 0, z: 6.3, yaw: 205, solid: true },
    oilLamp: { x: 3.6, y: 0.504, z: 6.62, yaw: 40, solid: false }, wickerBasket: { x: 5.98, y: 0, z: 2.5, yaw: 25, solid: true },
    bicycle: { x: 1.87, y: 0, z: 2.72, yaw: 90, solid: true, lean: 7, tone: 0.4, matte: true },
  },
  /** Limlom a két eresz alatt és az oromfalaknál: a hely és a fordulat. A `size` annak kell, aminek neki lehet menni. */
  clutter: {
    barrel: { x: 2.1, z: 1.95, yaw: 0 }, casesWest: { x: 0.5, z: 2.75, yaw: 82, size: [0.55, 0.7, 0.75] }, frames: { x: 0.08, z: 3.62, yaw: 90, size: [0.35, 0.8, 0.8] },
    chairs: { x: 7.05, z: 2.4, size: [1.3, 0.8, 0.6] }, tub: { x: 9.45, z: 2.2, yaw: 20, size: [0.6, 0.4, 0.6] }, cradle: { x: 10.5, z: 2.55, yaw: -14, size: [0.95, 0.7, 0.55] },
    sacks: { x: 11.45, z: 2.45, yaw: 0, size: [0.8, 0.7, 0.9] }, carpets: { x: 7.4, z: 1.6, yaw: 3 },
    boards: { x: 5.3, z: 7.45, yaw: -2 }, casesEast: { x: 4.75, z: 6.75, yaw: 170, size: [0.75, 0.6, 0.5] }, sash: { x: 6.1, z: 7.0, yaw: 180 },
    shelf: { x: 11.8, z: 5.95, yaw: -90, size: [0.4, 1.05, 1.15] }, skis: { x: 8.32, z: 6.42, yaw: 0 }, rope: { x: 3.9, z: 6.2, yaw: 180 }, papers: { x: 2.25, z: 6.6, yaw: 12, size: [0.42, 0.45, 0.4] },
  },
  trunk: { x: 3.25, z: 6.5, size: [0.92, 0.5, 0.5], yaw: 0 }, helmet: { x: 2.98, y: 0.5, z: 6.47 },
  /** A családi album a ládán, és a napló helye a karosszék ülésén, miután Dani elolvasta. A helyük közepe; az album mérete. */
  album: { x: 3.36, y: 0.504, z: 6.41, yaw: -9, size: [0.3, 0.046, 0.23] }, seat: { x: 3.44, y: 0.482, z: 2.9, yaw: -24 },
  chair: { x: 3.4, z: 2.75, yaw: 12 }, cabinet: { x: 8.95, z: 6.4, yaw: 174 }, sled: { x: 7.4, z: 6.35, yaw: 14 }, carton: { x: 10.35, z: 6.3, yaw: -20 }, crates: { x: 5.1, z: 2.55, yaw: 5 },
  /** A doboz egy ládán áll a kémény mögött, a számzárja a gerinc felé néz. */
  box: { x: 0.52, z: 6.2, stand: 0.46, size: [0.42, 0.2, 0.28] },
  /** Letaposott sáv a porban: a feljárótól a dobozig. */
  path: [[5.7, 5.0], [3.2, 4.6], [1.5, 4.55], [0.7, 4.75], [0.52, 5.5]], pathWidth: 0.34,
  /** A deszkák osztása (a padló textúrája szerint) és a rés szélessége. */
  plank: 1 / 6, gap: 0.007, glow: { color: 0xffb46a, level: 2.2 },
  /** Az álarcos lámpája lentről: a rések fénye, a kör sugara, az előrevetülő kéve hossza, a pára; `from`: a belépése után ennyi idő alatt jelenik meg. */
  lampBelow: { color: 0xf3f1ea, level: 9, radius: 0.75, reach: 2.4, haze: 2.2, from: [2.2, 5] },
  /** A padlás padlója ennyivel van a ház padlója fölött: a födém teteje. */
  rise: HOUSE.ceiling + STRUCTURE.slab,
  /** Lentről az előszobától ennyire távolodva már nem lehet a nyíláson át belátni a padlásra. */
  sight: 1.1,
  /** A régi mentésekben a padlás ennyivel odébb állt. */
  oldShift: 200,
  /** Egész halvány derengés a padláslyuk felől, hogy a sötétben is lehessen tájékozódni. */
  spill: { x: 5.6, y: 0.75, z: 4.6, color: 0xe8dccc, intensity: 2.4 },
  /** A sütött képe sötétebb, ezért finomabb a lépcsője; a hold és az ég itt erősebb. */
  lightmap: 1024, lightRange: 0.6, nightGain: 14, environment: 2.2, probe: { x: 6.6, y: 1.4, z: 4.3 },
  /** A levegő a tető alatt: sötét, alig ködös. */
  air: { color: 0x05070a, density: 0.012, /** A szem ilyen magasságai közt vált át a két szint levegője. */ between: [2.6, 3.3] }, moon: { color: 0x6d7f9f, level: 0.5 },
  /** A tető recsegése, másodpercenként, és a szél ereje fent. */
  creak: { min: 9, max: 24 }, windIn: 0.35,
} as const;

/** A padlás három emléktárgya közül kettő: a napló félszélessége és félhossza, az album fedelének vastagsága. Ránézés: milyen közelről, milyen szögben, és mennyit takarhat ki a bútor. */
export const KEEPSAKES = { diary: { w: 0.072, d: 0.1 }, album: { cover: 0.005 }, gaze: { near: 3.2, angleDeg: 13, slack: 0.65 } } as const;

/** A padlásfeljáró az előszoba mennyezetén: az északi szélénél fordul le, és a létrája a padlóig csúszik. */
export const LADDER = {
  angleDeg: 65, section: 1.06, reach: 3.02, width: 0.42, rungs: 0.27, thickness: 0.02, cord: { x: 6.24, z: 5.45, length: 0.62 },
  /** A panel lefordul, aztán csúsznak ki a fokok; másodperc. */
  /** Öreg, kézzel ácsolt darab: a deszkák, a hevederek, a szárak és a fokok színe, és hogy mennyire egyenetlenek, méterben. */
  tones: { board: 0xd6c0a6, batten: 0xb39c84, rail: 0xcdb497, rung: 0xead2b4, frame: 0xb9a28a, iron: 0x8c8278, rope: 0xd9c9a4 }, worn: 0.0028, boards: [0.155, 0.19, 0.13, 0.217],
  drop: 0.9, slide: 0.9, foot: { x: 6, z: 6.25 }, clear: 0.55,
  /**
   * A mászás: odalép, a fokokon végigmegy, és fent lelép a deszkára. A szem a létrától mindig ugyanolyan messze van.
   * `reach`: az út eleje és vége, amíg a játékos szeméből a létrához, majd onnan vissza jut. `from`, `to`: a szem helye a létra alján és tetején.
   * `aside`: az emelkedésnek ettől a részétől lép oldalra. `look`: hová néz lent és fent, fokban.
   */
  climb: { time: 4.4, reach: 0.16, from: 5.86, to: 4.48, aside: 0.72, bob: 0.025, steps: 5, look: { up: [24, 6], down: [-4, -52] } },
  top: { x: 5.3, z: 4.55, yawDeg: 90 }, solid: { x0: 5.77, x1: 6.23, z0: 5.0, z1: 5.8, height: 2 },
  hint: 9,
} as const;

/** A padlás hordója: a dongák száma, köztük a rés (radián), a sugár a peremen, és amennyivel a hasa nagyobb. `hoops`: magasság és szélesség. */
export const BARREL = { staves: 18, height: 0.74, end: 0.235, belly: 0.05, thick: 0.02, seam: 0.012, head: 0.045, hoops: [[0.05, 0.036], [0.2, 0.03], [0.54, 0.03], [0.69, 0.036]] } as const;

/** A doboz zárja: közelkép, tárcsák. A tárcsák párban állnak: év, hónap, nap. */
export const LOCK = {
  start: [0, 0, 0, 0, 0, 0], camera: { back: 0.185, up: 0.118, pitchDeg: -28, verticalFovDeg: 42 }, blendTime: 0.55, wheelStep: 40,
  /** Rozsdás lakat: a fekvő, hengeres házban hat számgyűrű, párban. A `y` a ház közepe a ládika aljától, az `out` a távolsága az elejétől. */
  dial: { radius: 0.0165, width: 0.0086, pitch: 0.0091, pair: 0.0016, y: 0.064, out: 0.024 }, spin: 14, /** A rozsda képe méterenként ennyiszer ismétlődik. */ rust: 14,
  /** A ház két vége a számgyűrűk szélétől: távolság és a gyűrűkhöz mért sugár. A kengyel vastagsága, és hogy a szára mennyivel van a gyűrűkön túl. */
  end: [[0, 0.96], [0, 1.1], [0.001, 1.16], [0.007, 1.17], [0.013, 1.1], [0.0185, 0.94], [0.0225, 0.7], [0.0245, 0.4], [0.025, 0]], bail: { thick: 0.0044, off: 0.0085, sag: 0.0052, boss: 0.0075 },
  /** Nyitáskor előbb a lakat pattan le (`fall` másodperc), aztán emelkedik a fedél (`lift`). */
  fall: 0.42, lift: 1.1, /** A kengyel felugrik, és elfordul az egyik szárán. */ shackle: { up: 0.011, turn: 62 }, askew: 14, lies: -84, lid: { open: 104 }, opened: 2.4,
} as const;

/**
 * A pince és a táró (docs/SPEC-3.md 3.3), a valódi helyén: a ház mögötti lejáró, a téglalépcső, a boltozatos pince a ház alatt, és a dél felé induló táró.
 * A ház koordinátáiban, a magasság a ház padlójától; a táró hossza (`s`) a kibontott faltól mérve.
 */
export const CELLAR = {
  /** Ami ennél mélyebben van, az a föld alatt van: a hó szintje fölötte marad. */
  under: -0.45,
  /** A lejáró külső mérete, a falvastagsága, és a teteje a háznál és a végén. */
  hut: { x0: 3.3, x1: 4.7, z0: -3.7, wall: 0.2, high: 2.28, low: 0.92, roof: 0.09, snow: 0.17, over: 0.13 },
  /** Az első kar észak felé visz le a pihenőig, a második dél felé, a ház alá. */
  stairs: { rise: 0.2, run: 0.25, first: 12, second: 5, from: -0.45 }, landing: { z0: -4.25, ceiling: -0.55 },
  passage: { x0: 4.75, x1: 5.65, height: 1.9, bend: -1.9 },
  room: { x0: 2.2, x1: 6.2, z0: 0.35, z1: 3.85, spring: 1.35, crown: 2.42 }, wall: 0.25,
  /** A kibontott fal: a nyílás, amelyen át lehet férni; a küszöbén egy sor tégla maradt. */
  hole: { x0: 2.78, x1: 3.82, height: 1.9, sill: 0.083, course: 1 / 12 },
  shelf: { x: 4.62, z: 3.3, yaw: -157, size: [1.1, 1.72, 0.32] }, potatoes: { x: 2.66, z: 1.15, yaw: 90, size: [0.95, 0.55, 0.62] }, coal: { x: 5.76, z: 2.35, yaw: -90, size: [0.95, 0.6, 0.66] }, crock: { x: 2.56, z: 2.35, radius: 0.21, height: 0.5 },
  /** A sűrítettlevegő-cső: itt jön ki a falból, eddig nyúlik be; a táróban a keleti oldalon fut tovább. */
  pipe: { x: 5.62, y: -2.25, z: 3.85, reach: 0.42, radius: 0.045, enters: 1.4, height: 1.32, off: 0.67 },
  /** Papa hallgatózóhelye: a sámli a cső szájánál, és a krétavonások a keleti falon, a pince padlójától `y` magasan. */
  stool: { x: 5.9, z: 3.42, yaw: -14, size: [0.38, 0.4, 0.27] }, chalk: { y: 1.02, z: 3.36, size: [0.8, 0.4], strokes: 38, color: 'rgb(222 218 206)' },
  /**
   * Hallgatózás: a kamera helye és iránya a cső szájánál, a közeledés és maga a hallgatás ideje, másodperc.
   * `hush`: ennyi marad közben a pince hangjaiból; `fade`: ennyi idő alatt halkulnak el.
   */
  listen: { x: 5.36, y: -2.17, z: 3.2, yawDeg: -112, pitchDeg: -7, verticalFovDeg: 44, blendTime: 1.1, time: 8, hush: 0.06, fade: 0.9, /** Ennyire fogja közel a telefont. */ phone: 0.93 },
  clearance: 0.16, probe: { x: 4.2, y: -1.9, z: 2 }, lightmap: 1024, lightRange: 0.6, environment: 1.6,
  /** A telefon visszaverődő fénye, és milyen gyorsan fogy a távolsággal. */ bounce: { level: 0.17, fall: 0.13 },
  /** Sütött derengés: a kamra lámpája a nyitott ajtón át, és alig láthatóan a pincében. */
  glow: { x: 4, y: 1.95, z: 0.75, color: 0xffb46a, intensity: 2.6 }, spill: { x: 4.2, y: -1.7, z: 2, color: 0xb9c6dc, intensity: 0.05 }, /** Ennyi marad a lépcső fényéből, ha a kamrában nem ég a lámpa. */ unlit: 0.05,
  /** Lent sötét, nedves levegő van; a szem e két magasság közt lép át bele. */
  air: { color: 0x030405, density: 0.03, between: [0.65, -0.5] },
} as const;

/** A kutatótáró: egyenes, ív nyugat felé, egyenes. A `length` a rácsig tart, a `dark` addig, ameddig a sötét még meg van építve. */
export const TUNNEL = {
  x: 3.3, straight: 10.5, radius: 5, bendDeg: 48, length: 30, dark: 42, slope: 0.03, half: 0.92, height: 2.06,
  /** Eddig lehet a középvonaltól oldalra menni: ott állnak az ácsolat oszlopai. */
  clear: 0.68, sets: { from: 1.1, every: 1.445, post: 0.15, lean: 0.07 }, rails: { from: 5.2, gauge: 0.46, off: -0.12, every: 0.72 },
  /** A vájat egyenetlensége, a háló lépése, és egész halvány derengés, hogy a szem a sötétben se vakon tapogatózzon. */
  rough: 0.15, step: 0.25, fill: 0.004, /** A táró nedves kőzete sötét: ennyivel világosabb, hogy a telefon fényénél kivehető legyen. */ lift: 2.1,
  /** Víz a járatfenéken: innen eddig, ekkora sávban. */
  water: { from: 8.5, to: 41, half: 0.86, lift: 0.014 },
  /** Nyomok a sárban: Papáé éles, csak befelé; a másiké elmosódott, többször oda-vissza. A `look` szakaszon nézhetők meg. */
  prints: { from: 0.75, stride: 0.62, look: [1.6, 4.6], /** Ennyivel a talaj fölött ér véget a célfelület: állva, előrenézve is elérhető. */ high: 0.35, lift: 0.012, max: 260, antal: { size: [0.3, 0.112], texture: 'footprint_antal', off: 0.36 }, stranger: { size: [0.31, 0.125], texture: 'footprint_mud', offs: [-0.36, 0.16, -0.46, 0.02] } },
  /** A tábla az utolsó ácsolaton, a rács előtt. */
  sign: { s: 28.45, off: -0.66, y: 1.36, size: [0.42, 0.27], paint: 0x8c8c8c }, lock: { off: 0.44, y: 1.02 }, bars: 0.115,
  /** A szemüveg a rácson túl, a sínek mellett. */
  glasses: { beyond: 2, off: 0.3, yaw: 158, /** A megcsillanás ereje. */ glint: 5 },
  /**
   * Kivájt pihenőfülke a nyugati falban, két ácsolat között; `s` a közepe. A `bench` mélysége és magassága, a `seen` a táró hosszában az a szakasz, ahonnan Dani szóvá teszi.
   * A tárgyak helye a pad közepétől a táró hosszában mérve.
   */
  niche: { s: 7.6, width: 1.3, depth: 1.5, height: 1.74, dome: 0.12, bench: { depth: 0.4, height: 0.4 }, seen: [6.3, 9.3], tin: { at: -0.34, radius: 0.078, height: 0.17 }, cloth: { at: 0.24, size: 0.36 }, lime: { at: -0.36, out: 0.24 } },
  /** Friss ütésnyomok a csövön, a fülkével szemben: hely és méret a táró hosszában. */
  dents: [[7.36, 0.011], [7.46, 0.016], [7.53, 0.013], [7.58, 0.018], [7.63, 0.015], [7.71, 0.017], [7.84, 0.01]],
  /** Aki idáig ért, és még nem nézte meg a csövet, illetve a nyomokat, annak maguktól tűnnek fel. */
  notice: { pipe: 2.2, /** A fülke után, hogy ott Dani arról beszélhessen; a nyomok még itt is látszanak. */ prints: 9.6 },
} as const;

/** A napló: a fénykép villanása (mp), és a mutató helye nyitáskor, a füzet méretének hányadában. */
/** A kinyitott könyvek az üzemben: a lap képének szélessége, a mutató kezdőhelye és a gerinc sávja a lap arányában. */
export const LEDGER_UI = { pixels: 2400, pointer: { x: 0.45, y: 0.6 } } as const;
export const DIARY_UI = { flash: 0.45, pointer: { x: 0.5, y: 0.62 } } as const;

/** A 3. fejezet ideje (docs/SPEC-3.md 4. fejezet), másodpercben, és a kezdőhelye: az előszobában, a bezárt bejáratnál. */
export const CHAPTER3 = {
  start: { x: 6, z: 7.9, yawDeg: 180 }, startLine: 2.2,
  hintSay: 90, hintNotebook: 180,
  /** Ennyi lelet kell a földszinten, mielőtt Dani a padlásra gondol. */
  papersNeeded: 2,
  /** Az utolsó lap után ennyivel jön a látogató. */
  intruderAfter: 12,
  /** Ennyi teljes sötétben töltött idő után jelenik meg a képernyő szélén a telefon gombja a pincében és a táróban. */
  darkHint: 6,
  /** SPEC-3 8.2, a jelenet kezdetétől: eláll a szél, kulcs fordul (`turn`), Dani megszólal, és a szél halkabban tér vissza. */
  visit: { turn: 1.5, key: 9, below: 14.5, hall: 18, steps: 6.3, wind: { stop: 0.4, back: 3.4, fade: 4, during: 0.45, after: 0.3 } },
  /** Ilyen közelről látja meg a nyitott pinceajtót; a kibontott falat pedig innen. */
  cellar: { x: 4, z: 0.1, seen: 3.2, wall: 2.6 },
  /** SPEC-3 8.6, a szemüvegre nézéstől: a kiáltás, a három koppanás és a vágás. A `near` a rácstól mért távolság, a `angleDeg` a tekintet eltérése. */
  glasses: { near: 2.1, angleDeg: 11, call: 4, knock: 13, end: 16, /** A csillanás a tekintet e két szöge közt erősödik fel, legfeljebb ilyen messziről. */ glint: [26, 7], reach: 7 },
  /** Hibakereséshez: a pincés lépések kezdőhelye; a táróban a kibontott faltól mért távolság. */
  below: { cellar: { x: 5.2, z: 0.2, yawDeg: 140 }, tunnel: 1.2, glasses: 27.6 },
  /** A végén nincs elsötétülés, hanem vágás. */
  end: { title: 1.1, leave: 6.5 },
} as const;

/** Egy ütés a kompresszorház ajtaján: mikor (mp), mivel, és mekkora erővel. */
export interface Blow { at: number; kind: 'rattle' | 'fist' | 'body'; force: number }
const blows = (kind: Blow['kind'], ...list: readonly (readonly [at: number, force: number])[]): Blow[] => list.map(([at, force]) => ({ at, kind, force }));

/** A 4. fejezet ideje (másodperc) és helyei (docs/SPEC-4.md). A helyek a bányaüzemben, a `MINE` szerint. */
export const CHAPTER4 = {
  start: { x: 187, z: 5.84, yawDeg: -58 }, startLine: 2.5, thinkLine: 11,
  hintSay: 90, hintNotebook: 180,
  /** SPEC-4 6.1: az első segítség ennyi idő vagy ennyi rossz válasz után jön, a második ennyivel később. */
  help: { first: 90, wrong: 3, second: 90 },
  /** Ennyi út után veszi észre a hókotró nyomát. */
  plowSeen: 199,
  /** SPEC-4 8.1: a fák közt haladó fehér láng. A játékos innen indítja; az úttól ennyire oldalt, ennyi ideig, és közben ennyit halad. */
  wanderer: { from: 214, ahead: 11, aside: 17, height: 1.15, time: 7.5, distance: 11, fade: 0.8, color: 0xfff0d2, halo: 1.5, bob: 0.05, pace: 5.6 },
  /** Ilyen közelről látja meg a sisakokat, illetve a feltört pecsétet; a pecsétről csak akkor szól, ha legfeljebb ennyire néz el mellette. */
  sights: { shelves: -13.6, helmets: 3.2, seal: 1.7, sealAngleDeg: 50 },
  /** Ennyivel a kapun belül már az udvaron jár; ilyen közel számít visszafordulásnak, és ennyire kell ellépnie, hogy újra szóljon. */
  gate: { entered: 1.2, near: 0.4, away: 2 },
  /** SPEC-4 6.5: a szalag eleje, vége, és ahol a gép áll. Ennyin belül ugrik egy rész elejére, és ennyin belül hallatszik beszédfoszlány. Tekerés: számjegy másodpercenként, koppintásra és nyomva tartva. */
  tape: { from: 296, to: 620, start: 612, snap: 3, near: 15, wind: { slow: 5, fast: 62, gather: 1.6 } },
  /** SPEC-4 8.4, másodperc a jelenet kezdetétől. `grace`: ennyi csend után indul. */
  pumps: { grace: 3, cross: 2, slam: 14, rumble: 18, line: 22, knock: 28, go: 37,
    /** Gábor útja a konténerből a gépházba, a zseblámpája és a vasajtó, amelyet maga előtt nyit. */
    gabor: { path: [{ x: 291.75, z: 12.9 }, { x: 291.75, z: 11 }, { x: 293.2, z: 9.6 }, { x: 301.4, z: 8.5 }, { x: 304.6, z: 8.5 }], pace: 1.4, step: 0.05, dim: 0.5, opens: 2.6, doorDeg: 100, doorTime: 0.9,
      torch: { color: 0xfff0d0, halo: 0.9, level: 0.5, pool: [1.9, 3.4], /** A folt rácsa: keresztben és hosszában. */ grid: [10, 14], /** Ennyiszer nagyobb az udvara, ha épp a néző szemébe világít. */ dazzle: 0.55, ahead: 0.35, aside: 0.22, height: 1, reach: 2.7 } },
    /** A morajlás ennyi idő alatt ér a teljes erejére; a lámpa ennyi ideig halványul; az üvegek ennyi ideig és ennyire remegnek. */
    swell: 5, /** A távoli morajlás lépésről lépésre mélyül: a lejátszás sebessége, és milyen gyorsan éri el. */ sink: { pumps: 1, office: 0.97, gabor: 0.94, chase: 0.9, signal: 0.85, end: 0.8 }, sinking: 0.08, dim: 1.6, shake: { time: 2.6, by: 0.004 }, panes: { x: 293.6, y: 4.9, z: -10.2 },
    /** A kopogás a csőhíd felől: három, szünet, három. */
    pipe: { x: 308, y: 4.3, z: -14.6 }, knocks: { every: 0.65, pause: 0.9, volume: 0.55 } },
  /** A magnó közelről; `noise`: ennyi ideig szól a zúgás, ha nincs ott semmi. */
  recorder: { view: { back: 0.86, up: 0.29, pitchDeg: -3, verticalFovDeg: 44 }, blendTime: 0.6, noise: 2.6 },
  /** Ennyi csend után teszi fel magának a kérdést a szalagról. */
  theoryAfter: 1.2,
  /** SPEC-4 8.7, másodperc azóta, hogy a hókotró elment, és csend van: az első kopogás, Dani mondata; a kopogás ennyinként ismétlődik, minden `caption`-edik felirattal. A `hear` után `limit` idővel Dani magától megtalálja a jelet. */
  signal: { knock: 4, hear: 9, every: 6, caption: 3, limit: 60,
    /** A jó válasz óta: újra kopog, Dani két mondata, és a vágás. */
    again: 0.6, say: 3, end: 10, cut: 15,
    /** A cső vége, ahonnan a kopogás szól, és a hangereje. */
    pipe: { x: 318.4, y: 1.1, z: 0.66 }, volume: 0.85,
    /** Ilyen közelről, ennyire felé nézve veszi észre a táblát. */
    board: { near: 3.6, angleDeg: 24 } },
  /**
   * SPEC-4 8.6: Dani a küszöbnél ennyivel beljebb van biztonságban; ekkor csukódik be mögötte az ajtó. Gábor odajön (`stand`). Ha a játékos addig nem
   * reteszel, ennél közelebb érve (`last`, m) Dani maga teszi meg. A `hush` a mondatok közti csend, a `rattle` a rángatás utáni. Ha Dani nem látja, ilyen messzire ér az ajtótól, mielőtt beül.
   */
  visit: { inside: 0.55, stand: { x: 314.5, z: 1.95 }, last: 3.2, hush: 0.9, lost: 13,
    /** Mit csinál az ajtóval az egyes lépéseknél (`SignalScene`, `PLEA`): rángatja, öklével veri, teljes súllyal nekiront. A `after` az ütések utáni csend; az utolsó után a leghosszabb. */
    acts: {
      try: { after: 1.1, blows: blows('rattle', [0, 0.7], [0.4, 0.9]) },
      pound: { after: 0.25, blows: blows('fist', [0, 0.7], [0.3, 0.85], [0.6, 1], [0.9, 1]) },
      shout: { after: 0.3, blows: [...blows('fist', [0.25, 1], [0.85, 0.8], [1.15, 1]), ...blows('rattle', [1.7, 1], [1.95, 1], [2.2, 1]), ...blows('fist', [2.7, 1])] },
      shove: { after: 0.35, blows: [...blows('body', [0, 0.8]), ...blows('rattle', [0.7, 1]), ...blows('body', [1.25, 1])] },
      rage: { after: 0.1, blows: blows('fist', [0.9, 0.7], [3.1, 0.8], [3.4, 0.9], [5.2, 1], [5.5, 1]) },
      last: { after: 3.4, blows: blows('body', [0, 1.35]) },
    },
    /** Az ütések hangja meglévő hangokból, rétegezve (hangerő, sebesség, késés); a `kick` a rándulás ereje. */
    blows: {
      rattle: { kick: 0.35, sounds: [{ id: 'door_locked', volume: 1.2, rate: 1 }] },
      fist: { kick: 0.55, sounds: [{ id: 'door_close', volume: 1, rate: 1.3 }, { id: 'boom_near', volume: 0.55, rate: 1.7 }] },
      body: { kick: 1, sounds: [{ id: 'boom_near', volume: 1.5, rate: 0.85 }, { id: 'door_close', volume: 1.1, rate: 0.75 }, { id: 'door_locked', volume: 1.3, rate: 0.9, delay: 0.14 }] },
    },
    /** A rándulás: lecsengés, rezgés (rad/mp), ez alatt áll meg; az ajtólap elfordulása (rad), a retesz ugrása (m), a lámpa kilengése (m), a kamera bólintása (fok) és süllyedése (m), és ilyen messziről fele akkora. */
    jolt: { decay: 7, frequency: 46, still: 0.01, leaf: 0.016, rod: 0.006, torch: 0.16, pitchDeg: 0.8, drop: 0.012, half: 3.5 },
    /** A lámpáját közben mozgatja: gyorsaság, oldalra és fel (m), elfordulás (rad). */
    sway: { rate: 1.25, side: 0.5, up: 0.22, turn: 0.3 } },
  /** A fekete képen még három koppanás, aztán a cím és a főmenü. */
  end: { knock: 1.3, knocks: 3, title: 4.8, leave: 11 },
  /** Ottó kazettája közelről; `settle`: ennyi ideig álljon egy időpont, hogy Dani szóljon róla; `opened`: ennyi ideig nézi, miután kinyílt. */
  cassette: { view: { back: 0.27, up: 0.23, pitchDeg: -40, verticalFovDeg: 42 }, blendTime: 0.55, settle: 0.9, opened: 2 },
  /** Az elszabadult csille ennyivel az ütközőbak mögött áll meg. */
  crashed: 1.17,
  /** A nyitva talált konténerajtó ennyire bentről nézve csukódik be Dani mögött. */
  shutBehind: 1.1,
  /** SPEC-4 8.4: amíg a konténerben van, a kályhánál áll, és ennyi időnként rak a tűzre egy papírt; közben hajol, és fellobban a láng. */
  burning: { at: { x: 291.72, z: 13.62 }, yawDeg: 90, every: 9, bend: [5.6, 8], bow: 0.42, read: 0.08, flare: 1.9, look: { x: 292.2, y: 0.95, z: 13.75 }, /** Ennyire világítja meg a neon; ilyen messziről látszik; és az ablaktól ilyen közel, ilyen szögben veszi észre Dani. */ light: 5, seen: 26, window: { near: 2.8, angleDeg: 30, edge: 0.12 } },
  /** SPEC-4 8.5: ennyivel az utolsó tárgy után szólal meg; itt áll az ajtóban; a beszélgetés végétől ennyivel gurul meg, és ennyivel csattan a csille; ennyivel később szól. */
  /** SPEC-4 8.6: a hókotró kitolat (Bézier), majd a kapun át az erdei úton idáig megy. */
  depart: { back: [[281.4, 11.6], [275.8, 9.34], [277.5, 3], [283.8, 3]], to: 186, step: 0.5, /** A kompresszorházból idáig hallani a motorját (x). */ heard: 240 },
  /** Az utolsó tárgy és a csend után ennyivel indul Gábor. Oldalról jön (`from`), az ajtó előtt megáll (`wait`; ha Dani már az ajtónál van: `near`, ott várja), kinyitja, és csak a kinyílt ajtón lép be (`opening`). */
  gabor: { after: 1.5, /** Dani beszéde közben ennyivel lassabban telik: a hosszú gondolatait nem várja végig. */ meanwhile: 0.14, from: { x: 294.6, z: 9.7 }, wait: { x: 291.6, z: 10.75 }, near: 1.8, opening: 1, at: { x: 291.75, z: 12.16 }, /** Ha Dani ennél közelebb áll az ajtóhoz, a lépcsőn áll meg. */ room: 1.05, step: 11.5, roll: 2, crash: 3.4, speak: 0.7, turn: 0.35, out: [{ x: 291.75, z: 11 }, { x: 293.2, z: 9.4 }], free: 1.6 },
  /** SPEC-4 6.9: Gábor keresése az udvaron, méter és másodperc. A `limit` után feladja, bármi történt. */
  chase: {
    limit: 180, grace: 4, hint: 3, tries: 3, catch: 1.5, lose: 6, listen: 2.6, replan: 0.5,
    pace: { search: 1.15, approach: 1.7, lured: 1.6, leave: 1.5 },
    /** 12 m-ig lát az 50°-os kúpban, azon kívül 4 m-ig; égő telefonlámpával messzebbről észreveszi. */
    sight: { angleDeg: 50, near: 4, distance: 12, phone: 1.5, notice: 0.6, /** A szem alatt ennyivel van Dani válla. */ chest: 0.35 },
    hear: { crouch: 0, walk: 4, fast: 8 },
    /** A körbejárás: hová áll, merre világít, meddig. */
    route: [
      { at: { x: 300.6, z: -1.4 }, face: { x: 299.9, z: -3.4 }, wait: 3 }, { at: { x: 301.4, z: -6.2 }, face: { x: 306, z: -9.6 }, wait: 3.5 },
      { at: { x: 294.5, z: -7.6 }, face: { x: 288.6, z: -10 }, wait: 3 }, { at: { x: 290.4, z: 3.6 }, face: { x: 291.4, z: 12 }, wait: 3 },
      { at: { x: 299.4, z: 4.2 }, face: { x: 305, z: 3 }, wait: 2.5 }, { at: { x: 309.4, z: -0.4 }, face: { x: 316, z: 2 }, wait: 2.5 }, { at: { x: 312.6, z: -6.6 }, face: { x: 305, z: -4 }, wait: 2 },
    ],
    /** Fény az aknatoronynál: az első próbálkozáskor egyszer felvillan, a harmadiknál kigyullad, és Gábor ide áll. */
    lamp: { at: { x: 308.9, z: -11.4 }, y: 1.1, flashAt: 14, flash: 1.3, /** Csak akkor villan, ha Gábor legalább ennyivel (fok) másfelé tart. */ aside: 60, lureAt: 5, stand: { x: 303.6, z: -5.9 }, halo: 1.9, /** Ennél közelebb Danihoz nem ég; ennyivel a kigyulladása után szól róla. */ keep: 7, say: 1.4 },
    plow: { x: 282.4, z: 9.4 },
    /** Innen indul újra Dani: a konténer sarka. A kép elsötétül (`fade`), és ennyi ideig sötét. */
    corner: { x: 293.42, z: 13.75, yawDeg: -90 }, fade: 0.45, hold: 0.7,
    /** Ekkor szólongatja Danit, a jelenet kezdetétől. */
    calls: [7, 38, 80], sweep: { rate: 1.05, angle: 0.75, follow: 4.5, turn: 1.9 }, /** A zseblámpa fénye a havon. */ beam: { from: 0.8, level: 0.62 },
    /** Útkeresés az udvaron: a rács köze, a test sugara, és ennyi helyet hagy szívesen. */
    grid: { cell: 0.25, radius: 0.32, room: 0.7, narrow: 2 },
  },
  /** Az emeleti ablakból egyszer látszik: ennyi idővel a rejtvények kezdete után villan fel, ha Dani odanéz. */
  /** `at`: a fény helye; `pitch`: ennyivel nézhet följebb vagy lejjebb nála a játékos, radián. */
  tower: { after: 25, angleDeg: 32, pitch: 0.42, time: 5, at: { x: 302.7, z: -4.7, y: 1.7 } },
  /** Hibakereséshez: a lépések kezdőhelye. */
  places: { gabor: { x: 289.4, z: 13.35, yawDeg: -60 }, chase: { x: 291.75, z: 11.2, yawDeg: 0 }, yard: { x: 276.5, z: 3, yawDeg: -90 }, lamps: { x: 288.55, z: -11.4, yawDeg: 0 }, dispatch: { x: 296, z: -15.6, y: 3.3, yawDeg: 180 }, office: { x: 291.6, z: 13.3, yawDeg: 90 }, signal: { x: 317.2, z: 2, yawDeg: -90 } },
} as const;

/**
 * Az égő ház látványa (SPEC-5 6.). Méterben, a ház rendszerében. A `rooms`: a füst sűrűsége, a korom ereje (0..1) és a két tűz fénye: hely és erő.
 * Az `embers` az első fény körül izzó, elszenesedett folt sugara.
 */
export const BLAZE = {
  /** A füst alja ennyi méteren sűrűsödik be; a hullámzása, a sodrása; a füst saját színe, és a benne derengő tűzé. */
  smoke: { ramp: 0.38, wave: 0.42, /** A zaj legfeljebb ilyen messziről vett mintája. */ reach: 2.2, thin: 0.035, drift: 0.16, color: [0.0052, 0.0046, 0.0042], glow: [1, 0.19, 0.02], scatter: 0.034 },
  /** A telefon fénye visszaverődik a füstről. */
  phone: 0.045,
  /** A füstben rövidebbre ér: ami messzebb van, arra árnyékot sem kell számolni. */
  phoneDistance: 6,
  /** A nyíláson át a füst miatt csak a létráról látszik a padlás: ekkora szemmagasságtól. */
  hatchEye: 1.85,
  /** A `keep`: ennyi marad a beégetett fényből, amelyet a füst is elvesz. */
  light: { color: [1, 0.27, 0.045], near: 0.45, bounce: 0.008, keep: 0.45 },
  rooms: {
    living: { density: 1.15, soot: 1, embers: 1.9, lights: [[2.6, 0.95, 5.1, 5.5], [1, 1.5, 7.9, 4.5]] },
    study: { density: 0.5, soot: 1, embers: 2.6, lights: [[1.4, 0.9, 1.3, 9], [0.7, 2.2, 2.2, 4]] },
    hall: { density: 2.4, soot: 0.75, embers: 0.35, lights: [[5.06, 1.3, 6.5, 0.9], [5.3, 2.5, 6.3, 0.35]] },
    kitchen: { density: 1.8, soot: 0.3, embers: 0, lights: [[6, 2, 3.9, 0.12], [0, 0, 0, 0]] },
    pantry: { density: 1.8, soot: 0.45, embers: 0, lights: [[3.1, 1.6, 1.4, 0.12], [0, 0, 0, 0]] },
    bedroom: { density: 1.8, soot: 0.3, embers: 0, lights: [[7.1, 2, 6.5, 0.1], [0, 0, 0, 0]] },
    bath: { density: 1, soot: 0.25, embers: 0, lights: [[0, 0, 0, 0], [0, 0, 0, 0]] },
    attic: { density: 1.3, soot: 0.8, embers: 1.7, lights: [[1.3, 3.5, 1.9, 4.2], [2.3, 4.3, 2.6, 2.4]] },
  },
  /** Ami a padlás utáni lépésekben más: ég a bejárat, és átizzik a kamra fala. */
  later: {
    hall: { density: 2.8, soot: 0.95, embers: 0.95, lights: [[6, 0.9, 8.5, 3], [5.1, 1.6, 6.5, 1.6]] },
    pantry: { density: 2.2, soot: 0.8, embers: 0, lights: [[3.1, 1.2, 1.5, 0.5], [3.2, 2.1, 1.1, 0.5]] },
  },
  /** Kint: a tető tüze és a nappali ablaka világítja meg a havat; az `embers` a tető izzó széle. */
  outside: { roof: [1.5, 7.6, 1.6, 9], window: [2.5, 1.5, 9.6, 1.4], embers: 1.9 },
  /** A játékos útját elzáró tűz: a nappali ajtaja, a padlás a dolgozó fölött; később a bejárat. */
  barriers: {
    always: [{ x0: 4.8, x1: 5.12, z0: 5.9, z1: 7.1, y0: 0, y1: 2.4 }],
    loft: [{ x0: 0, x1: 3.3, z0: 1.9, z1: 3.9, y0: 2.95, y1: 5.5 }],
    later: [{ x0: 5, x1: 7, z0: 7.55, z1: 9, y0: 0, y1: 2.6 }],
  },
  /** Térbeli lángok: a talpuk közepe és a méretük (szélesség, magasság, mélység). Egyszerre legfeljebb négy látszik. */
  volumes: {
    living: [{ x: 2.6, y: 0.74, z: 5, size: [1.5, 1.1, 0.95] }, { x: 0.95, y: 0.3, z: 8.1, size: [0.95, 1.5, 0.9] }],
    study: [{ x: 1.45, y: 0, z: 2.5, size: [1.3, 2.1, 0.7] }],
    attic: [{ x: 1.8, y: 2.95, z: 2.7, size: [2.2, 1.7, 1.1] }],
    later: [{ x: 6, y: 0, z: 8.45, size: [1.7, 1.9, 0.7] }],
  },
  /** A néző felé forduló lángok: hely, szélesség, magasság. */
  sheets: {
    living: [[2.6, 0.76, 4.74, 0.4, 0.75], [1.95, 0.76, 5, 0.38, 0.65], [2.6, 0.76, 5.26, 0.4, 0.7], [0.45, 0.1, 4.1, 1.1, 2.3], [0.5, 0, 5.6, 0.8, 1.3], [1.75, 0.5, 8.72, 0.8, 1.9], [2.6, 0.4, 8.75, 0.9, 1.5], [3.4, 0.5, 8.7, 0.8, 1.9],
      [4.55, 0, 3.7, 0.8, 1.6], [3.4, 0, 6.9, 0.7, 0.5], [1.6, 0, 6.3, 0.8, 0.6], [4.6, 0, 7.5, 0.6, 1.5],
      [0.4, 0.4, 6.8, 1.3, 2], [0.4, 0, 7.6, 1, 2.2], [2.5, 0.6, 3.25, 1.5, 1.9], [3.7, 0.5, 3.25, 1, 1.8], [2.2, 0, 5.7, 0.9, 0.5], [3.3, 0, 4.5, 0.7, 0.45]],
    study: [[0.5, 0, 0.8, 1.2, 2.3], [2.4, 0, 0.9, 1.1, 2.1], [1, 0, 1.8, 1, 1.6]],
    attic: [[0.6, 2.95, 1.9, 1.2, 1.7], [1.7, 2.95, 1.7, 1.3, 1.5], [2.7, 2.95, 2, 1, 1.3], [0.5, 2.95, 3.1, 0.9, 1.6], [1.5, 3.9, 2.5, 1.4, 1.5], [2.75, 2.95, 2.5, 0.6, 0.9]],
    later: [[5.4, 0, 8.3, 0.8, 1.7], [6.6, 0, 8.3, 0.8, 1.6], [6, 1.7, 8.75, 1.3, 1], [5.2, 0, 7.75, 0.5, 0.6], [6.75, 0, 7.85, 0.5, 0.7]],
    /** Ami a beszakadt födém lyukaiból csap fel. */
    holeDiary: [[3.05, 2.35, 2.5, 1, 1.9], [3.5, 2.35, 2.9, 0.9, 1.5], [3.2, 2.35, 3.1, 0.7, 1.2]],
    holeEnvelope: [[0.35, 2.35, 5.8, 0.8, 1.8], [0.7, 2.35, 6.2, 0.8, 2.1]],
    holeAlbum: [[2.9, 2.35, 6.4, 1, 1.7], [3.4, 2.35, 6.6, 0.9, 1.9], [3.1, 2.35, 6.85, 0.8, 1.4]],
        roof: [[0.2, 4, 1.6, 2.4, 4.4], [1.5, 4.2, 1.2, 3, 5.6], [2.8, 4.1, 1.6, 2.6, 4.8], [0.9, 4.9, 2.9, 2.2, 3.8], [2.2, 4.9, 3.1, 2.2, 3.5], [3.8, 4.5, 2.4, 1.8, 3.2], [4.6, 4.8, 3, 1.3, 2.2]],
  },
  /** Leszakadt, elszenesedett gerendák: a két végük és a vastagságuk. */
  beams: [[[0.3, 2.6, 6.2], [3.2, 0.06, 7.3], 0.14], [[3.6, 2.7, 8.6], [4.2, 0.07, 5.9], 0.13], [[0.2, 2.5, 2.4], [2.2, 0.06, 1.6], 0.14]],
  /** Zsarátnok: hány szemcse, mekkora dobozban, meddig és milyen magasra száll. */
  embers: { living: { at: [2.6, 0.2, 6], box: [4, 0.8, 4.5], count: 130, rise: 2.2, life: 3.4, size: 0.007 }, hall: { at: [5.5, 0.2, 6.5], box: [0.9, 1.6, 1.2], count: 26, rise: 1.2, life: 3, size: 0.006 },
    attic: { at: [2.2, 3.1, 2.8], box: [3.2, 0.8, 1.8], count: 90, rise: 1.9, life: 3, size: 0.007 }, roof: { at: [1.6, 5, 2], box: [3.4, 1, 2.6], count: 260, rise: 9, life: 4.5, size: 0.03 },
    later: { at: [6, 0.2, 7.7], box: [1.8, 1.2, 1.2], count: 60, rise: 1.8, life: 2.8, size: 0.007 } },
  /** A beszakadáskor: a tetőről hulló parázs, a lyukból felcsapó szikraeső, és ami utána is száll belőle. */
  falling: { at: [2.4, 5, 4.6], box: [4.4, 0.6, 4], count: 110, rise: -2.3, life: 1.5, size: 0.008 }, burst: { count: 190, rise: 2.5, life: 0.9, size: 0.009 }, drift: { count: 36, rise: 1.9, life: 2.6, size: 0.007 },
  /** A lyuk mélyének izzása, és a deszkák résein átszűrődő fény helyiségenként. */
  pit: { depth: 2.7, glow: 1.5, slab: 0.25 }, gaps: { color: [1, 0.2, 0.02], level: 11, rooms: { living: 1, hall: 0.4, pantry: 0.6, kitchen: 0.12, bedroom: 0.1, bath: 0.03 } },
  /** A tető fölötti megvilágított füstoszlop és a derengés az égen. */
  plume: { x: 1.8, y: 5, z: 1, width: 17, height: 30, lean: 13, opacity: 0.96, glow: 0.3 }, halo: { x: 1.5, y: 7.5, z: 0.5, radius: 13, level: 0.075 },
  /** A kandalló árnyékos fénye ezalatt a nappali közepén ég, és átvilágít az ajtón. */
  lamp: { x: 3.1, y: 1.15, z: 6.1, intensity: 9 },
  brightness: 1, calm: 0.35,
  /** Hány másodpercenként reccsen egy gerenda. */
  crack: [5, 13],
} as const;

/** Az 5. fejezet: az égő ház (SPEC-5). Idők másodpercben, magasságok a helyiség padlójától. */
export const CHAPTER5 = {
  start: { x: -7.5, z: 28.6, yawDeg: -29 },
  hintSay: 90, hintNotebook: 180,
  /** Dani mondatai az utcán, illetve a házba lépve, mielőtt a padlásra gondol. */
  lines: { glow: 4 },
  /** Feketéből: futó léptek a hóban ennyi ideig, ilyen sűrűn. */
  run: { time: 2.1, every: 0.27, volume: 0.9 },
  /**
   * Gábor kirohan a házból: honnan, milyen közel van ekkor Dani a kapuhoz (vagy mennyi idő után), milyen útvonalon ér a kapuba, milyen messziről
   * kiált még oda, legalább mennyit áll meg, és onnan merre fut az autóig. Ha Dani az útjában áll, ennyi ideig vár rá. Az elindulás után ennyivel szól Dani.
   */
  gabor: {
    at: { x: 6, z: 8.3, yawDeg: 0 }, notice: 10.5, patience: 40, hear: 16, haste: 3,
    toGate: [{ x: 6, z: 9.75 }, { x: 6.2, z: 13.5 }, { x: 6.1, z: 20 }, { x: 6, z: 25.6 }, { x: 6, z: 27.5 }], stop: 1.2,
    toPlow: [{ x: 5.9, z: 29 }, { x: 6.35, z: 31.9 }], blocked: 0.5, after: 3, dim: 0.75, street: 2.5,
  },
  /** A kanna a lépcső mellett, feldőlve. */
  fuelCan: { x: 7.95, z: 10.05, yawDeg: 34, size: [0.17, 0.35, 0.42], color: 0x7c1a12 },
  /** Anna hívása: belépés után ennyivel csörög, ilyen sűrűn; a köhögés a második mondata után; a tűz közben ennyire hangosodik. */
  call: { after: 5.5, every: 5, cough: 0.35, blaze: 1.7, grow: 25 },
  /**
   * A padlás (SPEC-5 8.3): a három menthető tárgy helye, és ami alattuk beszakad. `hole`: a lyuk (x0, x1, z0, z1); `cut`: ami a fölötte álló
   * tárgyakból vele zuhan; `kinds`: csak ezekből az anyagokból. Az idők a felvételtől: hullik a parázs és megbillen a padló, beszakad, megszólal Dani.
   */
  collapse: {
    tilt: 2, fall: 3, lost: 5, burst: 2.6, settle: 1.6, lean: 7, sink: 0.05, gravity: 7.5, tumble: 55, hang: 78, jag: 0.16, margin: 0.06, wall: 1.3, plank: 0.028,
    crack: [{ at: 0, rate: 0.62 }, { at: 1.1, rate: 0.8 }], density: 1.7, light: 4.2,
    zones: {
      diary: { hole: [2.72, 3.8, 2.2, 3.3], cut: [2.7, 3.99, 2.15, 3.45], kinds: ['linen'] },
      envelope: { hole: [0.06, 1, 5.5, 6.45], cut: [0.06, 1, 5.5, 6.44] },
      album: { hole: [2.46, 3.8, 6.02, 7.05], cut: [2.46, 3.81, 6.02, 7.05] },
    },
    /** A bútorok ennél nem magasabbak: ami fölötte van, az már a tető. */
    top: 1.04,
  },
  /** Lent, a létra után: a bejárat felé már tűz van, és a kamra a cél. */
  down: { door: 2, cellar: 7 },
  /** Ennyit bír a füstben, ennyi alatt tér vissza a levegője, a vizes törölköző szorzója, és ennyivel van a szája a szeme alatt. */
  air: { hold: 14, recover: 4, towel: 2, mouth: 0.16 },
  /** A füst alja lépésenként és helyiségenként. Ami hiányzik, ott tiszta a levegő. */
  smoke: {
    hall: { hall: 1.5, living: 0.9, kitchen: 1.9, pantry: 2.1, bedroom: 1.75, bath: 2.1, attic: 1.45 },
    attic: { hall: 1.5, living: 0.9, kitchen: 1.9, pantry: 2.1, bedroom: 1.75, bath: 2.1, attic: 1.3 },
    down: { hall: 1.1, living: 0.7, kitchen: 1.1, pantry: 1.3, bedroom: 1.3, bath: 1.3, attic: 1.1 },
    cellar: { hall: 1.1, living: 0.7, kitchen: 1.1, pantry: 0.9, bedroom: 1.3, bath: 1.3, attic: 1.1 },
    end: { hall: 1.1, living: 0.7, kitchen: 1.1, pantry: 0.9, bedroom: 1.3, bath: 1.3, attic: 1.1 },
  },
  /** Fulladás: köhögés ennyi időnként, a kép széle ettől sötétedik, a hangok ennyire tompulnak; az ájulás elsötétedése, sötétje és a kitisztulás. */
  choke: { cough: [1.1, 3.2], muffle: [5000, 420], warn: 0.12, faint: { out: 0.5, hold: 1.2, back: 1.6 } },
  /** Ennyivel a kapun kívül szól Dani; ilyen közelről lát be a nappaliba, és ennyire felé nézve. */
  gateOut: 0.9, sights: { near: 4.6, study: 7, angleDeg: 38 },
  /** A pincelépcsőn ennyivel lejjebb csukódik be mögötte az ajtó. */
  shutBelow: 0.15,
  /** A végén: a becsukódó ajtó után elsötétül, három gyengébb koppanás, cím, főmenü. */
  end: { dark: [1.6, 3.2], knock: 4.2, knocks: 3, every: 0.9, volume: 0.35, title: 8, leave: 14 },
  places: {
    hall: { x: 6, z: 8.1, yawDeg: 0 }, down: { x: 6, z: 6.25, yawDeg: 0 }, cellar: { x: 6.1, z: 2.9, yawDeg: 90 },
  },
} as const;

/** Ezek a tárgyak csak a háztól legfeljebb ekkora távolságra (a ház közepétől mérve) rajzolódnak ki. */
export const NEAR_ONLY = { models: ['telephone', 'towelRack', 'toiletPaperHolder', 'toiletPaperRoll'], x: 4.5, z: 4.5, distance: 8.5 } as const;

/** Párbeszéd: ennyi gondolkodás a kérdés után, és ennyi görgetés léptet egyet. */
export const CONVERSATION = { think: 0.45, wheelStep: 40 } as const;

/** A napló lapozása: ennyi görgetés egy lap, ennyi ideig (mp) és ennyi képpontról úszik be az új oldal. */
export const NOTEBOOK = { wheelStep: 40, turnTime: 0.18, slide: 18 } as const;

/** A 2. fejezet hókotrója. Az utcán keletről jön, a kapu felé fordulva áll meg, távozáskor kitolat, és nyugatnak megy tovább. */
export const PLOW = {
  /** Az út: egyenes a kanyarig, majd ív (Bézier) a megállóig. */
  from: [62, 34.2], bend: [[20, 34.2], [13, 34.2], [9.1, 35.7], [8.1, 32.9]], to: [-62, 34.2],
  cruise: 7, turnSpeed: 2.6, backSpeed: 2.1, acceleration: 2.4, brake: 7, pause: 1,
  /** Akkora helyet hagy a játékosnak; elölről és oldalról. `front`: a megálló után ennyire érne előre. A két kör, amelyen nem lehet átmenni. */
  clear: { ahead: 5.2, aside: 1.7, front: 3 }, body: { offset: 1.25, radius: 1.3 },
  /** Helyük az autó közepéhez képest: oldalra, föl, előre. Forgófény: fordulat másodpercenként, a nyaláb széle (koszinusz), derengés villódzáscsökkentéssel. */
  head: { x: 0.715, y: 0.865, z: 1.76, power: 430, tilt: -0.05, halo: 1.5, nearer: 0.7 }, beacon: { x: 0, y: 1.96, z: 0.05, power: 150, turns: 0.75, edge: 0.6, still: 0.22, halo: 1.9 },
  /** A tetőn lévő négy lámpa, a két fényszóróéval azonos fényű üveggel. A hátsó lámpák halványabbak. */
  roof: { x: [-0.51, -0.18, 0.18, 0.51], y: 2.22, z: -0.62, halo: 0.95 }, lens: 9, tail: [2.6, 0.06, 0.03],
  /** A sofőr ajtaja: nyitva (fok), és a nyitás gyorsasága. */
  door: { open: 62, rate: 5 },
  /** A sofőr mellett ide száll ki; az ajtót kikerülve innen indul. Az autó közepétől balra és előre. */
  stand: { x: 1.5, z: -0.4 }, round: { x: 2.35, z: -0.1 },
  /** A műszerfal fénye a sofőr arcán, és a belső világítás nyitott ajtónál. */
  dash: { x: 0.38, y: 1.2, z: 0.42, color: 0xffa860, driving: 0.4, open: 0.55 },
  /** Az ablakokra tapadt hó derengése. */
  frost: [0.07, 0.08, 0.1],
  /** A motor hangja távol ennyivel magasabb fordulaton. */
  engine: { idle: 0.92, drive: 1.28 },
} as const;

/** 8.4: Marci bácsi búcsúja és Gábor. Idő másodpercben, hely méterben. */
export const GABOR = {
  /** A két hely megnézése után ennyivel jön a hókotró. */
  after: 20,
  /** Marci bácsi ennyi idő múlva oltja el a lámpáját, és indul el. A keresés útvonala, és azon az a pont, ahol elköszön. */
  lampOut: 4.5, setOff: 5.6, line: [{ x: -7.1, z: 8.4 }, { x: -5.2, z: 10.2 }, { x: -1.5, z: 11.6 }, { x: 5, z: 12.7 }, { x: 8.4, z: 15.8 }, { x: 10.6, z: 18.9 }, { x: 11.7, z: 19.4 }], byeAt: 3,
  /** Ha Dani a házban van, bemegy hozzá az előszobába. */
  toHall: [{ x: 6, z: 9.62 }, { x: 6, z: 8.3 }],
  bye: { meet: 3.2, near: 7, patience: 10 }, heardAfter: 3.5,
  /** Marci bácsi a kapu keleti, Gábor a nyugati felén megy át; Gábor akkor indul, amikor Marci bácsi ideér. */
  leave: [{ x: 6.6, z: 19 }, { x: 6.42, z: 24 }, { x: 6.4, z: 27.4 }, { x: 7.4, z: 28.6 }, { x: 58, z: 28.7 }], crossFrom: 19.6,
  /** Az autó ajtajától a bejáratig, onnan a kandallóig. */
  /** Kiszállás: az ajtó ennyivel előbb nyílik, ennyi a mozdulat, és ennyi idő múlva csapódik be az ajtó. */
  exit: { lead: 0.55, time: 3, shut: 0.9, aligned: 0.15 },
  toDoor: [{ x: 6.35, z: 31.9 }, { x: 5.75, z: 29.8 }, { x: 5.6, z: 27.6 }, { x: 5.6, z: 26 }, { x: 6.1, z: 20 }, { x: 6.2, z: 13.5 }, { x: 6, z: 9.75 }],
  toFire: [{ x: 6, z: 8.3 }, { x: 5.9, z: 6.55 }, { x: 3.7, z: 6.55 }, { x: 1.85, z: 6.8 }],
  meet: { yard: 2.8, before: 25, door: 5, patience: 10 }, talk: { near: 4.5, patience: 20 }, ringEvery: 40,
  /** A dolgozószoba ajtaja, amelyre rá-ránéz, és mennyi ideig. */
  study: { x: 1.5, y: 1.3, z: 3 }, glance: 2.6, glanceAfter: [1, 3],
  /** Dani ekkor mondja ki, mit figyelt meg: Gábor már kint jár. */
  papersFrom: 10.5, stepRate: 1.06, doorVolume: 0.45,
  /** Kint ennyire látszik a környezet fényében; a motor elhalkulása itt kerül feliratra; a falióra ennyire hallatszik a motor mellett. */
  dim: 0.35, cabin: 0.8, fadeAt: -25, clock: 0.15,
} as const;

/** 8.5: a lámpa a kertben. */
export const GARDEN = {
  /** Dani ennyivel Gábor után szólal meg; a lámpa legkorábban `after`, a nappali ablaka `callAfter` után hív, és ennyi időnként újra. */
  aloneLine: 4, after: 45, callAfter: 120, callEvery: 45,
  /** Az utcán áll, a kerítés túloldalán, szemben a nappali ablakával. Ha Dani `near`-nél közelebb megy, elfut: a kapu nyílása előtt, vagy ha Dani a kapunál van, a másik irányba. */
  at: { x: 3.9, z: 28.5 }, clear: 14, near: 12, away: { east: [{ x: 58, z: 28.7 }], west: [{ x: -8, z: 28.9 }, { x: -48, z: 28.8 }] }, gateNear: 6, haste: 3.2, fleeing: 0.7,
  /** A jelenet kezdetétől: a szél elül, a láng meggyullad. Ránézés után ennyi ideig ég. */
  calm: 3, light: 3, seenFor: 13, unseen: 30, sweep: { time: 3.2, every: 14, from: -2, to: 7, z: 12.2, y: 1.9, intensity: 75, distance: 18 },
  /** Az eloltás után: a mondat, a fekete kép, a cím és a vége. */
  line: 2, black: 10.7, title: 11.7, end: 17.2,
  /** Ennyire kell a láng felé nézni (fok), és a láng magassága. */
  lookDeg: 15, height: 1.45, raise: 1.75, wind: 0.1, snow: 0.22, glare: 0.9, dim: 0.22,
  /** Az ablaküveg érdessége a jelenet alatt: a kandalló csillanása különben összetéveszthető volna a lánggal. */
  glass: 0.8,
} as const;

/** A prológus: idők másodpercben, helyek méterben. Külön helyszín a falutól messze nyugatra, az út +X felé tart. */
export const PROLOGUE = {
  /** Mikor hangzanak el vezetés közben a bemutató mondatok. */
  intro: { when: 2.2, who: 6.3, where: 13.5, why: 20.9, surprise: 34.6 },
  /** Itt akad el az autó közepe. */
  stop: { x: -300, z: 0 },
  drive: { speed: 6.4, cruise: 37, brake: 4.5 },
  /** A kép az elején ennyi idő alatt nyílik fel. */
  fadeIn: { from: 0.6, to: 3.2 }, cut: 0.7, open: 1.4,
  /** Ennyi ideig áll a játék címe a fekete képen, amikor Dani elindul gyalog. */
  title: 4.2,
  /** Egy próbálkozás legrövidebb és leghosszabb ideje, és a szünet két próba között. `idle`: ennyi várakozás után Dani magától próbálja. */
  tries: { count: 3, min: 1, max: 2.4, pause: 0.7, idle: 12, rock: 0.16 },
  quitPause: 2.2, readAtMost: 40, beepAfter: 2.2, phoneAfter: 1.4, phoneRaise: 0.6, readAtLeast: 1.5,
  /** Hol nyúlhat a csomagtartóba, milyen messze az autó mögött teheti le a jelzőt, és hol vált a kép. */
  trunk: { back: 2.05, reach: 1.7 }, triangle: { min: 3.4, max: 13, ahead: 0.8 }, earlyAt: 7, leaveAt: 11,
  exit: { side: -1.65, forward: 0.1 }, area: { west: 14, east: 22, side: 3.3 },
  /** Az út kanyarjai; a megállás előtti szakasz egyenes. */
  road: { half: 2.6, ruts: 0.78, ridge: 3.15, straight: 22, ease: 60, bends: [[7, 24], [1.2, 11]] },
  site: { x0: -612, x1: -212, half: 34, segment: 25, treesFrom: 5, clearing: 3.4, trees: 27 },
  lamps: [{ x: -274, z: -3.15 }, { x: -254, z: -3.15 }],
  sign: { x: -293.5, z: 4.1 },
  /** A falu első házai az elakadás előtt. */
  houses: [
    { x: -268, z: -12.5, side: 'north', roof: 'gable', width: 7, depth: 11, wall: 0xbfae86, trim: 0x54402e, lit: [true, true], smoke: true },
    { x: -262, z: 12, side: 'south', roof: 'tent', width: 10, depth: 9, wall: 0xa9b09c, trim: 0x4a3a2c, lit: [true, false, true], smoke: false },
    { x: -246, z: -12, side: 'north', roof: 'tent', width: 10, depth: 9, wall: 0xb59c80, trim: 0x553a2a, lit: [false, true, true], smoke: true },
  ],
  /** Fényszóró és vészvillogó. */
  head: { power: 360, height: 0.66, ahead: 1.95, tilt: -0.045, color: [1, 0.87, 0.66] }, blink: { power: 2.6, period: 0.8, reach: 1.85, height: 0.68 },
  /** Dani szeme az ülésben, az autó középpontjától: előre, fel, jobbra. */
  eye: { x: -0.12, y: 1.17, z: -0.36 }, lookYawDeg: 125, clock: '16:55', seenKey: 'harmadik-teritek:prologue',
} as const;

/** A döndülés hossza, és mikor csördülnek meg a poharak. */
export const RUMBLE = { duration: 6, glassRattle: 0.8 } as const;

/** Egy felirat ideje: alap + karakterenként. */
export const SUBTITLE = { baseTime: 1.5, perCharacter: 0.06 } as const;

/** Hangimitáció a felirat mellé, másodpercben: szinkronhang nincs, a beszéd tompa, szavak nélküli mormogás. */
export const MUMBLE = {
  rate: 22050, /** Ennyi mintánként igazodik a rezonancia. */ retune: 16, lead: 0.05, short: 0.15, long: 0.21, wordGap: 0.035, comma: 0.16, stop: 0.32, tail: 0.12,
  /** A szótag ekkora része a mássalhangzó, és ennyire halkabb a hangsúlytalan szótag. */
  onset: 0.28, unstressed: 0.72,
  /** Milyen gyorsan csúszik át egyik szótag a másikba, és milyen lágyan indul. */
  glide: 0.035, attack: 0.012,
  /** Hangmagasság: szótagonkénti eltérés, remegés, és a kérdés végének emelkedése. */
  waver: 0.07, jitter: 0.0016, question: 0.38,
  second: 0.5, poles: 3, loudness: 0.16, rumbleCut: 0.012,
  /** Lejátszáskor. Megszakításkor ennyi idő alatt hal el. */
  volume: 2.4, release: 0.06,
  /** Csúcskorlátozó: ettől lehet hangos a beszéd torzítás nélkül. A `boost` a korlátozás utáni erősítés. */
  limit: { threshold: -14, knee: 8, ratio: 12, attack: 0.003, release: 0.15 }, boost: 1.25,
  /** Beszéd alatt a folyamatos környezeti hangok ennyire halkulnak, és `hold` után lassan térnek vissza. */
  duck: { level: 0.4, down: 0.15, hold: 0.4, up: 1.2 },
  /** Szereplőnél, akinek a hangja a szájától szól. */
  refDistance: 2.2, /** A telefon hangja vékony, ezért a fül hangosabbnak hallja. */ bandGain: 0.7,
} as const;
/** A szereplők hangja (`mumble.ts`). */
export const SPEAKERS = {
  dani: { pitch: 112, fall: 0.16, tract: 1, cutoff: 620, breath: 0.22, pace: 1 },
  /** Mély, rekedt, lassú. */
  marci: { pitch: 88, fall: 0.2, tract: 0.9, cutoff: 560, breath: 0.42, pace: 1.12 },
  /** Középmagas, sima, gyors. */
  gabor: { pitch: 128, fall: 0.12, tract: 0.97, cutoff: 700, breath: 0.12, pace: 0.88 },
  /** Gábor, amikor kiabál; és amikor utána egészen halkan szólal meg. */
  gaborShout: { pitch: 172, fall: 0.04, tract: 1.06, cutoff: 1350, breath: 0.3, pace: 0.84, volume: 1.7 },
  gaborLow: { pitch: 112, fall: 0.16, tract: 0.95, cutoff: 560, breath: 0.34, pace: 1.12, volume: 0.75 },
  /** Vékony telefonhang: a `band` a vonal sávja (Hz). */
  /** Anna a vezetékes telefonon. */
  anna: { pitch: 198, fall: 0.15, tract: 1.1, cutoff: 1300, breath: 0.26, pace: 1, band: [400, 2500] },
  operator: { pitch: 186, fall: 0.1, tract: 1.14, cutoff: 1500, breath: 0.2, pace: 0.92, band: [420, 2600] },
  /** Az 1986-os szalag hangjai: keskeny sáv, recsegés. Ottó mély és nyugodt, Antal rekedtebb, a diszpécser hivatalos. */
  dispatcher: { pitch: 142, fall: 0.08, tract: 1.04, cutoff: 1300, breath: 0.3, pace: 0.9, band: [480, 2300] },
  otto: { pitch: 94, fall: 0.18, tract: 0.92, cutoff: 1150, breath: 0.18, pace: 1.08, band: [400, 2200] },
  antal: { pitch: 118, fall: 0.22, tract: 0.98, cutoff: 1200, breath: 0.45, pace: 1.02, band: [440, 2300] },
} as const;

/** Élő szereplők (`world/characters`). Méter, másodperc, radián. */
/** Hó a szereplő ruháján: kint ennyi mp alatt lepi be, bent ennyi alatt olvad el; `arrived`: amennyi már rajta van, ha kintről érkezik. */
export const SNOW_ON_CLOTHES = {
  gatherTime: 75, meltTime: 45, arrived: 0.6, color: [0.74, 0.78, 0.84],
  /** A foltok és a szemcsék sűrűsége (1/m), a felület dőlése, ahonnan megmarad, üresen és teljesen belepve, és a szélük. */
  patch: 38, grain: 160, from: 1.25, to: 0.45, ragged: 0.8, edge: 0.22, flakes: 110, flakeShare: 0.14,
  /** A csizmaszár peremén, ebben a magasságban nem ül meg. */
  bareShin: [0.2, 0.55],
  materials: ['wool', 'body', 'leather', 'coat'],
} as const;

/** Szereplőnként a séta: sebesség, a felvett mozgás sebessége, lépéshossz; a hajlott hát; és van-e nála lámpa. */
export const FIGURES = {
  /** `run`: ekkora sebességgel fut, a mozgás ennyivel halad, és ekkorákat lép. */
  marci: { pace: 0.82, clipSpeed: 0.82, stride: 0.6, stoop: 0.1, lamp: true, run: { pace: 4.6, clipSpeed: 5.84, stride: 1.75 } },
  gabor: { pace: 1.12, clipSpeed: 1.01, stride: 0.64, stoop: 0, lamp: false, run: { pace: 5, clipSpeed: 5.84, stride: 1.75 } },
  /** Az álarcos: egyenes háttal, lassan. */
  masked: { pace: 0.7, clipSpeed: 0.82, stride: 0.6, stoop: 0, lamp: true, run: undefined },
} as const;

export const CHARACTER = {
  /** A séta sebessége, és amennyivel a felvett mozgás halad. */
  speed: 0.82, clipSpeed: 0.82, acceleration: 1.6, stride: 0.6, arrive: 0.04, stepRate: 9,
  turnSpeed: 2.1, turnPace: 0.85, turnStep: 0.55, walkAngle: 0.5,
  /** Ekkora eltérésnél fordul a játékos felé az egész testével, és ennyinél áll meg. */
  faceAngle: 0.95, faceDone: 0.12,
  /** A játékos nem mehet ennél közelebb, és járás közben ennyire előtte várja meg. */
  radius: 0.5, stopAhead: 1.15, stopAside: 0.5,
  /** Ennyi várakozás után kikerüli az útjában állót: ekkora távolságban, szűk helyen közelebb. */
  patience: 4, detour: 1.05, squeeze: 0.8, push: { time: 3, pace: 0.6 },
  /** Az arc 0,8 m-nél közelebbről nem látszik szemből: elfordítja a fejét. */
  tooClose: 0.8, avoidYaw: 0.75, avoidPitch: -0.25,
  gazeYaw: 1.05, gazePitch: 0.45, gazeGiveUp: 2.2, gazeRate: 4.5, /** Ennyire írja felül a tekintet a felvett fejmozgást. */ gazeHold: 0.85, eyeTurn: 0.3, eyeAbove: 0.1,
  /** E két sebesség között vált a séta futásra. */
  runFrom: [1.2, 2.6],
  fade: 0.6, lookEvery: 14, stoop: 0.1,
  blink: { every: [2.2, 5.5], time: 0.17, angle: 0.5 }, jaw: 0.085, mouthRate: 28,
  /** A lámpát tartó jobb kar: felkar, alkar, csukló; lelógatva és felemelve. */
  arm: { carry: [0.05, 0.25, 0], raised: [0.5, 1.15, -0.1], /** A másik szeme elé tartja a lámpát, középre fordított karral. */ dazzle: [2.1, 0.35, -0.3], inward: 0.35 }, armCalm: 0.9, raiseRate: 2.2, dazzleRate: 9, curl: 0.75, grip: [0.09, 0.03, 0],
  /** A valódi árnyékát ennyi időnként rajzoljuk újra járás közben és állva, felváltva a tűznél és a lámpánál. */
  shadowInterval: { moving: 0.05, still: 0.2 },
  shadow: { size: 0.95, strength: 0.62 }, lightRate: 4,
  /** Kint a hóról, a küszöbön az előszoba falairól visszavert fény is éri. */
  outsideLight: 3.2, doorstepLight: 2.4,
} as const;
/** M8 próbajelenet: Marci bácsi az ajtóban, majd a nappaliban. */
export const CHARACTER_TRIAL = {
  player: { x: 6.1, z: 5.4 }, door: { x: 6, z: 9.62 }, inside: [{ x: 6, z: 8.3 }, { x: 5.9, z: 6.55 }, { x: 3.7, z: 6.6 }],
  before: 2.5, stare: 3, rest: 9, stepRate: 0.88,
} as const;
export const CARBIDE_LAMP = { color: 0xfff0d2, intensity: 1.15, distance: 6, flicker: 0.09, fade: 5, glow: 9, /** Fényudvar a láng körül, méterben; csak a kerti jelenetben. */ halo: 1.1 } as const;

/** 3. fejezet: az álarcos alak esze. Méter, másodperc, m/s. SPEC-3 6.2, 6.3, 8.3. */
export const HUNTER = {
  search: 0.7, herd: 1,
  /** Milyen messziről hallja meg: szabadon, illetve falon vagy csukott ajtón át. */
  hear: { crouch: [1.5, 0], walk: [4, 2], fast: [8, 5], door: [6, 4], switch: [4, 2] },
  /** `phone`: égő telefonlámpával ennyiszer messzebbre lát; `notice`: ennyi idő, míg felfogja, amit lát. */
  sight: { angleDeg: 100, near: 1.3, distance: 5, phone: 2, notice: 0.4 },
  /** Hallgatózás; az első zaj után ennyivel jön a második, amelyikre már elindul; a táv ekkora részén belül elsőre is. */
  listen: 4, again: 0.8, loud: 0.4, inspect: 6,
  /** Terelés: ennyi idő után adja fel, ilyen közelről már egyenesen odamegy, ennyi patthelyzet után is; ekkora közből figyel. */
  lose: 8, close: 2.2, standoff: 5, keep: 1.4, replan: 0.5, stepAside: 2.5,
  /** Aki ennyi ideig ilyen közel van, azt kiteszi; `raise`: ekkor emeli a szeme elé a lámpát. */
  catch: { distance: 1.2, raise: 0.4, time: 1 },
  /** A széknél a várakozás ekkora részéig hajol. */
  bent: 0.62,
  /** Benéz a padlásra: a létra aljánál vár (`before`), felmászik, körbevilágít, lejön; akit meglát, azt `stare` ideig nézi. */
  peek: { at: { x: 6, z: 6.1 }, before: 1.8, up: 2.6, look: 9, stare: 6, down: 2.2 },
  /** Ennyivel azelőtt még látta Danit, hogy az elbújt: tudja, hol van. */
  sawHide: 1.2, guard: 8,
  watch: 6,
  /** Ettől kezdve hazaindul, akármi történik; legkésőbb a `limit`-re lent van. */
  homeAfter: 180, limit: 240,
  /** A várakozások ennyivel térhetnek el. */
  spread: 0.15,
  at: { exit: { x: 6, z: 8.6 }, doorstep: { x: 6, z: 8.15 }, aside: { x: 5.55, z: 7.75 }, wardrobe: { x: 8.72, z: 5.2 }, cellar: { x: 4, z: 0.8 }, },
  /** A kislány képe a hálóban. */
  portrait: { x: 11.8, z: 6.85 },
  /** A körbejárás megállói. `lamp`: lekapcsolja a villanyt, ha ég; `light`: égve hagyja; `chair`: felállítja a feldőlt széket; `front`: kitárja a bejáratot. */
  route: [
    { room: 'hall', at: { x: 5.6, z: 8.3 }, face: { x: 5.25, z: 8.8 }, wait: 1.2, act: 'lamp' },
    { room: 'living', at: { x: 4.4, z: 5.9 }, face: { x: 4.94, z: 5.85 }, wait: 1.2, act: 'lamp' },
    { room: 'living', at: { x: 2.6, z: 6.75 }, face: { x: 2.6, z: 5.26 }, wait: 6, act: undefined },
    { room: 'living', at: { x: 1.3, z: 6.05 }, face: { x: 1.3, z: 5.15 }, wait: 5, act: 'chair' },
    { room: 'bedroom', at: { x: 7.6, z: 5.85 }, face: { x: 7.06, z: 5.85 }, wait: 1.2, act: 'lamp' },
    { room: 'bedroom', at: { x: 8.72, z: 5.2 }, face: { x: 11.8, z: 6.85 }, wait: 8, act: undefined },
    { room: 'kitchen', at: { x: 6.8, z: 3.35 }, face: { x: 6.68, z: 3.94 }, wait: 1.2, act: 'lamp' },
    { room: 'bath', at: { x: 9.6, z: 2.65 }, face: { x: 9.06, z: 2.65 }, wait: 1.2, act: 'lamp' },
    { room: 'bath', at: { x: 10.3, z: 2.4 }, face: { x: 10.5, z: 3.6 }, wait: 3, act: undefined },
    { room: 'hall', at: { x: 5.55, z: 8.1 }, face: { x: 6, z: 9.6 }, wait: 10, act: 'front' },
    { room: 'pantry', at: { x: 4.45, z: 0.95 }, face: { x: 4.94, z: 0.84 }, wait: 1.2, act: 'light' },
  ],
  /** Útkeresés: a rács köze, a test sugara, ennyi helyet hagy szívesen a falnál, és ott ennyivel drágább az út. */
  grid: { cell: 0.1, radius: 0.27, room: 0.42, narrow: 2, /** Ekkora kör, amelyen Dani nem fér át. */ body: 0.55, /** Ennyi helyet próbál végig, ha félre kell állnia. */ tries: 80 },
  /** Ennyire hagyja maga mögött az ajtót, mielőtt becsukja. */
  shutBehind: 1.15,
} as const;

/** Az álarcos alak teste, lámpája és hangja. */
export const INTRUDER = {
  /** A pinceajtó, ahonnan jön; a kulcs hangja után ennyivel nyílik az ajtó, és lép be. */
  door: { x: 4, y: 1, z: 0.3 }, arrive: { open: 2.5, enter: 4.5 },
  earHeight: 1.5, /** A szem alatt ennyivel van a mellkas: ha azt látja, Danit látja. */ chest: 0.3,
  /** Mennyire tartja maga elé a lámpát járás közben. */
  carry: 0.55, glow: 1.6, glare: 0.35, /** Vakításkor: ennyire ragyog a lámpa, és a kidobás kezdetétől ennyi ideig tartja fent. */ dazzle: { glare: 2.2, hold: 0.8 },
  beam: { intensity: 11, distance: 9, angleDeg: 50, penumbra: 0.9, forward: 0.12, drop: -0.35, raised: 0.1, boost: 1.7, turn: 1.05, follow: 5 },
  sweep: { rate: 1.1, angle: 1 }, shadowInterval: 0.05,
  /** Ilyen közel van az ajtónyílásban; ennyire tőle engedi el; és ekkora körben nem csukja rá Danira. */
  through: 0.45, letGo: 2.4, doorway: 0.95,
  step: { rate: 0.74, limp: 0.02, volume: 1.15 },
  /** A be- és a kilégzés kezdete közti idő; nyugodtan és Dani láttán; a visszatartott lélegzet után ennyivel szólal meg. */
  breath: { gap: 1.9, rest: 2.9, rates: { calm: 1, close: 1.14 }, held: 0.6 },
  captionRange: 6, captionEvery: 25,
  /** A létrán, benézéskor: a teste ennyit emelkedik, eddig megy a nyílás alá, és ekkora szögben fordul körbe (a törzse csak `body` részben). */
  climb: { rise: 1.95, rungs: 7, z: 5.2, settle: 0.2, turn: 2.6, body: 0.6 },
  /** Ennyivel hajol le a székért, radiánban. */
  bow: 0.75,
} as const;
/** Amikor az alak utoléri Danit. Másodpercek a kezdettől; `out`: ekkor kerül a ház elé, `locked`: ennyi ideig zárt az ajtó. */
export const EVICTION = { white: 0.14, hold: 0.7, fade: 0.6, out: 1.5, dark: 0.9, open: 1.1, locked: 10, at: { x: 6, z: 11 } } as const;
/** Bújás a háló ruhásszekrényében: a szem a két ajtó közti résnél. */
export const HIDING = {
  time: 0.7, inside: { x: 8.9, z: 4.36 }, outside: { x: 8.9, z: 5.2 }, sound: { x: 8.9, y: 1.1, z: 4.65 },
  eye: { x: 8.9, y: 1.52, z: 4.67 }, lean: 0.045, yaw: 0.65, pitch: 0.4,
  /** A szekrény belseje a szem körül: két ajtólap, köztük a rés (`gap`), és zárt oldalak. `behind`: a hátlap ennyivel van a szem mögött. */
  closet: { ahead: 0.15, gap: 0.042, half: 0.61, y0: 0.1, y1: 1.94, board: 0.02, behind: 0.012, color: 0x6c5e50, /** Ha a hálóban nem ég a lámpa, ennyi marad a fényéből. */ unlit: 0.4, /** A lapok fényessége: a rés éle a kinti fénytől világosabb. */ shade: { door: 1, side: 0.55, edge: 2.2 } },
} as const;
/** Papa feldőlt széke: az alak felállítja, és Papa helyére, az asztalfőhöz tolja. `at`: a talppont útja, `t`: a mozdulat hányadánál. */
export const FALLEN_CHAIR = {
  time: 3.4, upright: 0.42, yaw: 90,
  slide: [{ t: 0, x: 1.3, z: 5.3 }, { t: 0.45, x: 1.24, z: 5.26 }, { t: 0.78, x: 1.18, z: 5 }, { t: 1, x: 1.4, z: 5 }],
} as const;
/** Dani telefonjának lámpája. */
export const PHONE_LIGHT = { color: 0xdbe7ff, intensity: 26, distance: 14, angleDeg: 21, penumbra: 0.6, reach: 4, follow: 11, hand: { right: 0.16, down: 0.22 }, clickVolume: 0.35,
  /** Közelképnél a kéz a zár fölé emeli a telefont, és arra irányítja. */
  close: { reach: 0.26, right: 0.1, down: -0.08, intensity: 0.6 },
  /** A ládikához közel Dani visszább fogja a fényt, hogy olvasni lehessen: ettől a távolságtól (m) kezdve, eddig, ennyire; `apart`: ennyire kell felé néznie (koszinusz). */
  soft: { from: 2.4, to: 1.5, intensity: 4.6, follow: 5, apart: [0.75, 0.93] } } as const;
/** M13 próbajelenet. A `seed` rögzíti az éjszakát; `undefined`: mindig más. */
export const HUNT_TRIAL: { player: { x: number; z: number }; before: number; between: number; lamps: readonly string[]; seed: number | undefined } =
  { player: { x: 5.9, z: 7.4 }, before: 6, between: 18, lamps: ['living', 'hall', 'kitchen', 'bedroom', 'bath'], seed: undefined };

/** A ház válasza egy koppanásra: a kamera megrándul, a lámpák elhalványulnak. `decay`: a lecsengés gyorsasága. */
export const KNOCK_JOLT = { decay: 6.5, rise: 0.02, pitchDeg: 0.75, drop: 0.014, frequency: 58, dim: 0.65 } as const;

/** 8.2 előtt: a jég reccsenése a nappali ablakához hív. Másodpercek; a `line` és a `look` a reccsenéstől, illetve a mondattól számít. */
export const WINDOW_CALL = { delay: 2.5, line: 1.6, repeat: 25, look: 2.6, figureFade: 1.2 } as const;

/** 8.1 jelenet, másodpercben a kezdetétől. */
export const KNOCK_TIMELINE = {
  radioCrackle: 0, radioOff: 2.5, ambientDuck: 2.5, ambientDuckTime: 4, ambientLevel: 0.3,
  silence: 7, silenceFade: 0.6, firstKnocks: 9, knockCount: 3, knockInterval: 0.9, secondKnocks: 14.5, firstKnockGain: 0.8, secondKnockGain: 1, rattleGain: 0.3,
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
  /** Az alak az ablakban, mielőtt kiderül, hogy Dani tükörképe: ennyivel áll az üveg mögött, és ennyire takar. */
  figure: { depth: 1.1, reach: 0.5, cover: 0.9, strength: 0.018, body: { radius: [0.29, 0.14], top: -0.45, bottom: -1.62, color: 0x0c0d10 } },
  /** A koppanás hangereje: távoli. */
  knockGain: 0.45, silenceTime: 0.4,
} as const;

/**
 * Az 1986-os fénykép: Antal és Imre a lámpakamra előtt. A méterek a két szem közti ponthoz mérnek,
 * a tábla és az óra helye a kép arányában van.
 */
export const MINERS_PHOTO = {
  /** A kamera elé tartva ennyire világos. */ overlayLevel: 1.15,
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
  /** A 4. fejezet folyosójával egyezik (`MINE.corridor`). */ board: { first: 301, columns: 6, rows: 5, missing: 317, x: 0.6, y: 0.07, width: 0.371, height: 0.505 }, rack: { x: 0, y: 0.1, width: 0.3, height: 0.62 },
} as const;

/** 8.2 jelenet, másodpercben a kezdetétől. A mondat után két másodperc csend, aztán egyetlen koppanás. */
export const REFLECTION_TIMELINE = {
  photoUp: 0.4, photoUpTime: 1.2, him: 1.8, room: 1, roomTime: 2, flare: 5.2, faceTime: 1.8,
  photoBeside: 8.7, photoBesideTime: 1.6, line: 12.2, knock: 16.6, black: 18.6, title: 19.6, end: 24.2,
} as const;

export const AUDIO = {
  clearCutoff: 20000, occludedCutoff: 900, openDoorCutoff: 4000, /** A padlásra a födémen át szűrődik fel a ház: tompán, de Dani feszülten figyel, ezért kiemelve. */ loftCutoff: 1300, loftGain: 1.9, cutoffFade: 0.15,
  /** Ennyi idő alatt halkul el a ház, ha a játékos kilép, és szólal meg újra, ha belép. */
  wallFade: 0.6,
  /** A tompítás ennyi időnként számolódik újra. */
  occlusionInterval: 0.1,
  /** Ebben a magasságban vizsgáljuk a takarást: a bútorok fölött, az ajtók szemöldöke alatt. */
  occlusionHeight: 1.5,
  tileRooms: ['kitchen', 'pantry', 'bath'],
  windFade: 1.2, groupFade: 0.2, hush: 0.12,
  crouchStepVolume: 0.45, fastStepVolume: 1.4,
  /** A lépéshangok magassága legfeljebb ennyivel tér el, hogy ne legyenek egyformák. */
  stepRateSpread: 0.06,
  /** Az illesztés zúgása ennyi idő alatt követi a közeledést. */
  humFade: 0.25,
  crackle: { steps: 22, min: 0.05, max: 1.1 },
  hintVolume: 0.5,
  /** A pincében a ház tompán, halkan szól, a táróban sehogy; a szélből ennyi marad a pincében. A visszhang: késés, ismétlés, és mennyi hallatszik belőle. */
  cellar: { cutoff: 420, gain: 0.5, wind: 0.3 }, echo: { delay: 0.31, repeat: 0.52, cutoff: 1500, cellar: 0.16, tunnel: 0.6, fade: 0.4 },
  /** A bányaüzem falain át ennyi hallatszik; ilyen közel egy ajtóhoz a hang az ajtóé. */
  works: { gain: 0.35, door: 0.5 },
  /** Csepegés: ennyi időnként, a játékostól eddig. */
  drip: { min: 0.8, max: 3.4, reach: 9, soft: 0.5, spread: 0.17 }, /** A táró levegője ennyivel a játékos előtt szól; a pincében a kibontott falból. */ airAhead: 4,
  /** Hangerő, és térbeli hangnál az a távolság, amelyen belül nem halkul. */
  /** A prológus motorhangja: alapjárat és teljes gáz közti hangmagasság, és a szél ereje az utastérben. */
  engine: { idle: 0.75, full: 1.9, quiet: 0.45, fade: 0.12, cabinWind: 0.35 },
  levels: {
    wind_out: { volume: 0.4 }, wind_in: { volume: 0.4 },
    fire_loop: { volume: 1.3, refDistance: 1.2 }, clock_loop: { volume: 0.5, refDistance: 0.8 },
    radio_loop: { volume: 0.45, refDistance: 4 },
    steps_snow: { volume: 0.35 }, steps_wood: { volume: 0.35 }, npc_snow: { volume: 0.5, refDistance: 1.4 }, npc_wood: { volume: 0.55, refDistance: 1.4 }, steps_tile: { volume: 0.3 },
    door_open: { volume: 0.7, refDistance: 1.2 }, door_close: { volume: 0.8, refDistance: 1.5 },
    door_locked: { volume: 0.7, refDistance: 1.2 }, light_switch: { volume: 0.6, refDistance: 0.8 },
    rumble: { volume: 1, refDistance: 6 }, glass_rattle: { volume: 0.7, refDistance: 1.5 },
    knock_pipe: { volume: 0.72, refDistance: 7 }, knock_boom: { volume: 0.36, refDistance: 7 }, ice_crack: { volume: 0.9, refDistance: 3 },
    ladder: { volume: 0.8, refDistance: 2 }, dial_click: { volume: 0.7, refDistance: 0.6 }, box_open: { volume: 0.7, refDistance: 0.8 }, page: { volume: 0.5 }, attic_wind: { volume: 0.45 }, roof_creak: { volume: 0.6, refDistance: 2 }, steps_plank: { volume: 0.4 },
    breath: { volume: 0.3 }, align_hum: { volume: 0.3 },
    blaze_far: { volume: 0.5 }, blaze_near: { volume: 1.1, refDistance: 2.2 }, beam_crack: { volume: 0.9, refDistance: 3 }, beam_fall: { volume: 1, refDistance: 3.5 }, cough: { volume: 0.6 }, breath_smoke: { volume: 0.5 },
    engine_loop: { volume: 0.55 }, wheel_spin: { volume: 0.45 }, car_door: { volume: 0.7 }, sms_beep: { volume: 0.5 },
    doorbell: { volume: 0.4, refDistance: 6 }, phone_line: { volume: 0.35 }, phone_cut: { volume: 0.32 }, phone_ring: { volume: 0.55, refDistance: 3 }, line_break: { volume: 0.4 },
    carbide_hiss: { volume: 0.12, refDistance: 0.5 }, cup_down: { volume: 0.8, refDistance: 1.4 }, plow_loop: { volume: 0.75, refDistance: 5 }, lamp_light: { volume: 0.9, refDistance: 7 }, lamp_out: { volume: 0.9, refDistance: 7 }, ruler: { volume: 0.5 },
    drip: { volume: 0.55, refDistance: 1.6 }, tunnel_air: { volume: 0.55, refDistance: 2.5 }, pipe_hum: { volume: 0.8 }, steps_stone: { volume: 0.36 }, steps_mud: { volume: 0.4 }, knock_near: { volume: 0.95, refDistance: 9 }, boom_near: { volume: 0.6, refDistance: 9 },
    forest_wind: { volume: 0.5 }, mercury_hum: { volume: 0.42, refDistance: 3 }, stove_iron: { volume: 0.8, refDistance: 0.9 }, iron_door: { volume: 0.8, refDistance: 1.8 }, container_door: { volume: 0.75, refDistance: 1.6 },
    pumps_near: { volume: 0.85, refDistance: 2.6 }, pumps_far: { volume: 0.42 }, tape_noise: { volume: 0.22 }, tape_wind: { volume: 0.3 }, tape_click: { volume: 0.55, refDistance: 1 }, fuse_switch: { volume: 0.6, refDistance: 1.2 }, fuse_trip: { volume: 0.85, refDistance: 1.6 }, pencil: { volume: 0.4 }, cart_roll: { volume: 0.9, refDistance: 6 }, cart_crash: { volume: 1, refDistance: 14 }, steps_metal: { volume: 0.38 }, steps_concrete: { volume: 0.34 },
    mask_in: { volume: 0.55, refDistance: 1 }, mask_out: { volume: 0.6, refDistance: 1 }, lock_turn: { volume: 0.9, refDistance: 3 }, cellar_door: { volume: 0.8, refDistance: 3 }, wardrobe: { volume: 0.7, refDistance: 1 },
  },
} as const;

/**
 * A 4. fejezet bányaüzeme: saját hely, a háztól és a prológustól távol. X kelet, Z dél, Y fel; a hó a `GROUND.level` magasságában van, a padlók 0-n.
 * Az épületek falai a külső síkjukkal vannak megadva (SPEC-4 3.1).
 */
export const MINE = {
  /** Ettől keletre minden pont a bányaüzemé. */
  from: 150,
  road: { x0: 164, x1: 262, half: 2.6, ruts: 0.95, ridge: 3.3, walk: 3.05, bend: 9, turns: 2.2, step: 0.5, trees: 26, treesFrom: 6.4, segment: 24.5, back: 183.5 },
  yard: { x0: 273, x1: 323, z0: -18.5, z1: 17, margin: 11, step: 0.4 },
  gate: { x: 273, z: 3, width: 5.4, /** A tábla a két oszlopán, a bejárat mellett. */ sign: { x: 272.6, z: 7.2, y: 1.72, size: [1.72, 0.78] } },
  fence: { post: 2.5, height: 2.1, wires: 5, radius: 0.012 },
  /** Az üzemépület: földszint, fölötte az emelet a keleti felén. */
  plant: { x0: 283, x1: 297, z0: -18, z1: -10, wall: 0.35, ceiling: 3, upper: 3.3, upperFrom: 290, upperCeiling: 6.1, roof: 0.35, eave: 0.2,
    lampRoom: 286.75, guard: 290.35, stairs: -16.45, partition: 0.1 },
  stairs: { x0: 290.6, x1: 295.46, z0: -17.65, z1: -16.5, count: 18, open: 291.6 },
  container: { x0: 287, x1: 293, z0: 12, z1: 14.4, wall: 0.06, ceiling: 2.35, roof: 0.15 },
  pumps: { x0: 303, x1: 308, z0: 6, z1: 11, height: 3.2, door: 8.5 },
  compressor: { x0: 316, x1: 321, z0: 0, z1: 4, wall: 0.3, ceiling: 2.8 },
  /** A falra festett jelek a cső mellett, a kompresszorház északi falán: a festés közepe, alja, mérete; a sorok (`top`: az első közepe a tetejétől), és a jó jel melletti pöttyök. */
  signals: { x: 319.46, y: 1.1, w: 1.6, h: 1.22, top: 0.41, row: 0.165, dots: { x: 1.17, step: 0.052, gap: 0.075, radius: 0.0155, color: [1.15, 0.82, 0.42] } },
  /** A hókotró forgófénye az ajtón át: a csukott ajtó rése és a fényfolt széle, méter; erősség. */
  /** A bejáratok fémajtaja: a lap vastagsága, ennyire áll ki a tok a falból, és ennyivel szűkebb oldalanként és fölül a falnyílásnál, hogy a tok a fal élét eltakarja (m). */
  ironDoor: { thick: 0.06, reveal: 0.012, inset: 0.026 },
  /** A kompresszorház ajtajának retesze belül: magasság, a rúd hossza és vastagsága, ennyit csúszik a falba, és milyen gyorsan (lecsengés). */
  bolt: { y: 1.36, length: 0.34, thick: 0.022, edge: 0.05, slide: 0.1, follow: 14, color: 0x9db4bc },
  doorLight: { crack: 0.018, soft: 0.03, gain: 9, /** Gábor zseblámpája: erősség, csukott ajtónál a réseken ennyiszer erősebb, és a kúp széle, közepe (fok). */ torch: { gain: 12, leak: 7, outer: 52, inner: 20 } },
  windows: {
    lamps: { x0: 284.3, x1: 285.7, y0: 1.1, y1: 2.1 }, guard: { x0: 292.3, x1: 294.3, y0: 0.95, y1: 2.15 }, dispatch: { x0: 291.3, x1: 295.9, y0: 4.15, y1: 5.65 },
    container: { x0: 287.7, x1: 289.3, y0: 0.95, y1: 1.85 }, issue: { z0: -13.6, z1: -12.2, y0: 1.02, y1: 2 },
  },
  doors: [
    { id: 'mine-front', wall: 'x', x: 288.55, z: -10.17, width: 1, height: 2.1, outside: 1, state: 'closed', hinge: 'min', swing: -1 },
    { id: 'mine-lamps', wall: 'z', x: 286.75, z: -15.5, width: 0.9, height: 2.1, state: 'closed', hinge: 'max', swing: -1 },
    { id: 'mine-guard', wall: 'z', x: 290.35, z: -12.5, width: 0.9, height: 2.1, state: 'ajar', hinge: 'min', swing: 1 },
    { id: 'mine-dispatch', wall: 'x', x: 296.05, z: -16.45, y: 3.3, width: 0.9, height: 2.1, state: 'closed', hinge: 'max', swing: 1 },
    { id: 'mine-container', wall: 'x', x: 291.75, z: 12.03, width: 0.9, height: 2.05, outside: -1, state: 'closed', hinge: 'max', swing: -1 },
    { id: 'mine-compressor', wall: 'z', x: 316.15, z: 2, width: 1, height: 2.1, outside: -1, state: 'closed', hinge: 'min', swing: -1 },
  ] as readonly DoorDef[],
  /** Lépcsőfok a bejáratok előtt: a hó és a padló közt félúton. */
  steps: [{ x0: 287.55, x1: 289.55, z0: -10, z1: -9.35 }, { x0: 291.05, x1: 292.45, z0: 11.4, z1: 12 }, { x0: 315.35, x1: 316, z0: 1.3, z1: 2.7 }],
  tower: { x: 305, z: -9.2, base: 2.6, top: 1.1, height: 21, collar: { half: 1.7, height: 0.62 }, /** Innen már meg lehet nézni az akna száját. */ reach: 3.4 },
  bridge: { path: [[297, -14.6], [319, -14.6], [319, 0.2]], y: 4.3, radius: 0.15, gap: 0.42, trestle: 5.4 },
  rails: { x0: 299.6, x1: 313.4, z: -3.4, gauge: 0.6, carts: [[303.2, 0], [305.3, 2], [311.4, -3]], bumper: 299.9 },
  plow: { x: 281.4, z: 11.6, yawDeg: 68, halo: 0.35, lens: 0.5, /** Gábor zseblámpája, amíg beszáll. */ torch: { from: 0.8, to: 6, halfAngle: 0.4, level: 0.45 } },
  /** Higanygőzlámpa az oszlopon. A fénye a fénytérképen is ugyanez; a fákat, a csilléket és a havazást ez világítja. */
  lamp: { x: 297.5, z: 2.2, height: 7.6, arm: 1.3, color: 0xd6f0e2, intensity: 125, halo: 4.4, glow: 26 },
  neon: { x: 290, z: 13.2, length: 1.2, color: 0xdcebff, intensity: 9, glow: 5, /** Hó az ablakon: a fényessége, a párkányi kupac magassága középen és a sarkokban, a zúzmara sűrűsége. */ window: { snow: 0.85, drift: 0.13, corner: 0.2, haze: 0.5 } },
  stove: { x: 292.35, z: 13.85, y: 0.42, color: 0xff7a2c, intensity: 0.85, glow: 3.2, halo: 0.75 },
  /** Fénytérkép: `ground` ennyiszer kisebb felbontást kap. A `sky` a havas felhők derengése. */
  lightmap: { size: 2048, range: 2, ground: 0.42, padding: 3, layers: ['base', 'lamp'], sky: { color: 0x5f6f8f, intensity: 0.045 }, fill: [0.0016, 0.0018, 0.0022] },
  probes: { plant: { x: 288.55, y: 1.5, z: -13.5 }, dispatch: { x: 293.5, y: 4.8, z: -13.4 }, container: { x: 290, y: 1.4, z: 13.2 }, compressor: { x: 317.4, y: 1.5, z: 2 }, dark: 0.7, lit: 1 },
  hum: { x: 297.5, y: 7, z: 3.5 },
  /**
   * A felvételi folyosó északi fala. A helyek a bányászfotó hátterével egyeznek (SPEC-4 8.3): a `photo` a fényképezőgép, a fal síkjában `height` magas a kép.
   * A `board.y` és a `rack.y` az aljuk, a többi hely a közepük.
   */
  corridor: {
    photo: { x: 288.25, y: 1.482, z: -14.95, height: 1.94 },
    clock: { x: 288.166, y: 2.2, radius: 0.165 }, board: { x: 289.05, y: 1.336 }, rack: { x: 287.27, y: 1.055, w: 0.84, h: 1.2, depth: 0.2 },
    /** 1986-ban ég a villany: a folyosó és a lámpakamra izzója. A `duration`: ennyi ideje van a játékosnak a nevet megtalálni. */
    past: { duration: 10, bulbs: [[288.6, 2.44, -15.6], [285, 2.44, -13.6]], color: 0xffdcae, intensity: 7, glow: 9, lens: 3.4, /** Ennyire kopott a fal akkor a maihoz képest. */ wear: 0.2 },
  },
  /** A kulcsszekrény a lámpakamrában, a kiadóablak mellett. Az `y` az alja. */
  keys: { z: -14.35, y: 1.22, w: 0.62, h: 0.62, depth: 0.09, columns: 5, rows: 3, /** A „Kutatótáró” kampója: oszlop és sor. */ research: [2, 1] },
  /** A két könyv az asztalokon; észak felől olvasható. A `page` egy lap szélessége. */
  books: { lampBook: { x: 285.75, y: 0.8, z: -11.2, yawDeg: 4 }, guardBook: { x: 293.25, y: 0.77, z: -10.9, yawDeg: -6 }, /** Nyugat felől olvasható. */ eventLog: { x: 295.2, y: 4.09, z: -13.66, yawDeg: 86 }, page: 0.3 },
  /** A kapcsolótábla a lépcső mellett, a folyosó felé néz. Az `y` az alja; `first`: a felső sor karjának magassága a tábla aljától. */
  power: { x: 290.3, y: 1.27, z: -15.99, w: 0.62, h: 0.84, depth: 0.1, columns: 3, dx: 0.195, dy: 0.3, first: 0.52, main: { x: 0, y: 0.725 },
    /** A kar kitérése be- és kikapcsolva, a mozgása gyorsasága, és a főbiztosíték lecsapódása után ennyi idővel áll vissza minden, mp. */
    lever: { deg: 38, rate: 22 }, trip: 1.5, /** Az emeleti izzó, amelyet Dani rögtön le is kapcsol: a helye, és ennyi ideig ég. */ bulb: { x: 293.5, y: 5.57, z: -13.4, color: 0xffd9a0, intensity: 4.2, glow: 5, time: 0.55 } },
  /** A diszpécser asztali lámpája: lefelé világít, kintről nem látszik. A magnó skálája és a számláló helye a gép közepéhez képest: jobbra, föl, előre. */
  desk: { x: 295.5, y: 4.55, z: -13.36, color: 0xffcf94, intensity: 1.5, glow: 5, spread: [0.42, 0.62], bounce: 0.085, floor: 3.28 },
  recorder: { x: 295.35, y: 4.09, z: -12.85, scale: { color: 0xffb060, intensity: 0.06, glow: 2.6, side: 0.06, up: 0.2, out: 0.42 }, counter: { side: 0.115, up: 0.247, out: 0.141, w: 0.112, h: 0.044 },
    /** A tekercsek fordulata másodpercenként lejátszáskor, illetve egységnyi tekerésnél. */ play: 0.35, wind: 0.07, needle: 0.5 },
  /** A falitérkép: a kép közepe a nyugati falon, és a mérete. */
  map: { x: 290.384, y: 4.95, z: -13.1, w: 2.1, h: 1.4 },
  /** A konténer iratai. `gateKey`: a kampó helye; a lapoknál a közepük és a szélességük; `defector` észak felől olvasható. A kazettánál `z` az eleje, `dial.y` a tárcsák tengelye az aljától. */
  office: {
    gateKey: { x: 290.75, y: 1.4, z: 14.302 }, plan: { x: 288.62, y: 0.7925, z: 12.74, w: 0.29, yawDeg: 6 }, defector: { x: 290.4, y: 0.3065, z: 14.11, w: 0.2, yawDeg: 172 },
    cassette: { x: 287.86, y: 0.79, z: 12.86, w: 0.3, h: 0.115, d: 0.2, dial: { radius: 0.0175, width: 0.0135, pitch: 0.0175, y: 0.05, out: 0.004 }, label: [0.2, 0.062], lidDeg: 108, lift: 1.1, note: 0.13 },
  },
  /** A szalagok polca. Egy hónap négy doboz; az utolsó hónap helye üres. */
  tapes: { x: 292.3, y: 4.5, from: -0.77, step: 0.128, months: 12, each: 4 },
} as const;

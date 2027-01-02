/** `pipe`: a cső zúgása; akkor is szól, amikor a többi elhallgat. `dry`: olyan, mint az `sfx`, de a föld alatti visszhang nem ismétli. */
export type SoundGroup = 'ambient' | 'radio' | 'voice' | 'sfx' | 'dry' | 'pipe';
export interface SoundDef { files: readonly string[]; group: SoundGroup; loop: boolean; spatial: boolean; caption?: string }

const variants = (name: string, n: number) => Array.from({ length: n }, (_, i) => `audio/${name}_${i + 1}.ogg`);
const one = (name: string) => [`audio/${name}.ogg`];

export const SOUNDS = {
  wind_out: { files: one('wind_out'), group: 'ambient', loop: true, spatial: false },
  wind_in: { files: one('wind_in'), group: 'ambient', loop: true, spatial: false },
  fire_loop: { files: one('fire_loop'), group: 'ambient', loop: true, spatial: true },
  clock_loop: { files: one('clock_loop'), group: 'ambient', loop: true, spatial: true },
  radio_loop: { files: one('radio_loop'), group: 'radio', loop: true, spatial: true },
  steps_snow: { files: variants('steps_snow', 6), group: 'sfx', loop: false, spatial: false },
  steps_wood: { files: variants('steps_wood', 6), group: 'sfx', loop: false, spatial: false },
  /** Egy szereplő lépései, a helyükről. */
  npc_snow: { files: variants('steps_snow', 6), group: 'sfx', loop: false, spatial: true },
  npc_wood: { files: variants('steps_wood', 6), group: 'sfx', loop: false, spatial: true },
  steps_tile: { files: variants('steps_tile', 6), group: 'sfx', loop: false, spatial: false },
  door_open: { files: variants('door_open', 3), group: 'sfx', loop: false, spatial: true },
  door_close: { files: one('door_close'), group: 'sfx', loop: false, spatial: true },
  door_locked: { files: one('door_locked'), group: 'sfx', loop: false, spatial: true },
  light_switch: { files: one('light_switch'), group: 'sfx', loop: false, spatial: true },
  rumble: { files: one('rumble'), group: 'sfx', loop: false, spatial: true },
  glass_rattle: { files: one('glass_rattle'), group: 'sfx', loop: false, spatial: true },
  knock_pipe: { files: variants('knock_pipe', 3), group: 'sfx', loop: false, spatial: true, caption: 'knock.caption' },
  /** A koppanás dübörgése a padlón át: ugyanonnan jön, de messzebbre hallatszik. */
  knock_boom: { files: variants('knock_boom', 3), group: 'sfx', loop: false, spatial: true },
  ice_crack: { files: one('ice_crack'), group: 'sfx', loop: false, spatial: true },
  breath: { files: one('breath'), group: 'voice', loop: false, spatial: false },
  engine_loop: { files: one('engine_loop'), group: 'sfx', loop: true, spatial: false },
  wheel_spin: { files: one('wheel_spin'), group: 'sfx', loop: true, spatial: false },
  car_door: { files: one('car_door'), group: 'sfx', loop: false, spatial: false },
  sms_beep: { files: one('sms_beep'), group: 'sfx', loop: false, spatial: false },
  /** A 2. fejezet hangjai. */
  doorbell: { files: one('doorbell'), group: 'sfx', loop: false, spatial: true, caption: 'caption.doorbell' },
  phone_line: { files: one('phone_line'), group: 'sfx', loop: false, spatial: false },
  phone_cut: { files: one('phone_cut'), group: 'sfx', loop: false, spatial: false },
  carbide_hiss: { files: one('carbide_hiss'), group: 'sfx', loop: true, spatial: true },
  cup_down: { files: one('cup_down'), group: 'sfx', loop: false, spatial: true },
  plow_loop: { files: one('plow_loop'), group: 'sfx', loop: true, spatial: true, caption: 'caption.plow' },
  lamp_light: { files: one('lamp_light'), group: 'sfx', loop: false, spatial: true },
  lamp_out: { files: one('lamp_out'), group: 'sfx', loop: false, spatial: true },
  ruler: { files: one('ruler'), group: 'sfx', loop: false, spatial: false },
  /** A 3. fejezet hangjai: az álarc szelepe, a pincezár és -ajtó, a ruhásszekrény. */
  mask_in: { files: variants('mask_in', 3), group: 'sfx', loop: false, spatial: true, caption: 'caption.mask' },
  mask_out: { files: variants('mask_out', 3), group: 'sfx', loop: false, spatial: true },
  lock_turn: { files: one('lock_turn'), group: 'sfx', loop: false, spatial: true, caption: 'caption.key' },
  cellar_door: { files: one('cellar_door'), group: 'sfx', loop: false, spatial: true },
  wardrobe: { files: one('wardrobe'), group: 'sfx', loop: false, spatial: true },
  /** A padlásfeljáró, a doboz zárja, a napló lapja, és ami a tető alatt hallatszik. */
  ladder: { files: one('ladder'), group: 'sfx', loop: false, spatial: true },
  dial_click: { files: one('dial_click'), group: 'sfx', loop: false, spatial: true },
  box_open: { files: one('box_open'), group: 'sfx', loop: false, spatial: true },
  page: { files: variants('page', 3), group: 'sfx', loop: false, spatial: false },
  attic_wind: { files: one('attic_wind'), group: 'ambient', loop: true, spatial: false },
  roof_creak: { files: variants('roof_creak', 3), group: 'ambient', loop: false, spatial: true },
  steps_plank: { files: variants('steps_plank', 4), group: 'sfx', loop: false, spatial: false },
  /** A pince és a táró: csepegés, a táró levegője, lépések, és a három koppanás közelről. */
  drip: { files: variants('drip', 4), group: 'dry', loop: false, spatial: true },
  pipe_hum: { files: one('pipe_hum'), group: 'pipe', loop: true, spatial: false },
  tunnel_air: { files: one('tunnel_air'), group: 'ambient', loop: true, spatial: true },
  steps_stone: { files: variants('steps_stone', 6), group: 'sfx', loop: false, spatial: false },
  steps_mud: { files: variants('steps_mud', 6), group: 'sfx', loop: false, spatial: false },
  knock_near: { files: variants('knock_pipe', 3), group: 'sfx', loop: false, spatial: true, caption: 'caption.knockNear' },
  boom_near: { files: variants('knock_boom', 3), group: 'sfx', loop: false, spatial: true },
  /** A bányaüzem (4. fejezet): az erdő szele, az udvari lámpa zúgása, Gábor kályhája, vasajtók, lépések betonon és a konténerben. */
  forest_wind: { files: one('forest_wind'), group: 'ambient', loop: true, spatial: false },
  mercury_hum: { files: one('mercury_hum'), group: 'ambient', loop: true, spatial: true },
  stove_iron: { files: one('stove_iron'), group: 'ambient', loop: true, spatial: true },
  iron_door: { files: one('iron_door'), group: 'sfx', loop: false, spatial: true },
  container_door: { files: one('container_door'), group: 'sfx', loop: false, spatial: true },
  /** A szivattyúk: közelről a gépházból, távolról a falakon és a padlón át. */
  pumps_near: { files: one('pumps_near'), group: 'ambient', loop: true, spatial: true },
  pumps_far: { files: one('pumps_far'), group: 'ambient', loop: true, spatial: false },
  /** A magnó: zúgás, tekerés közben csipogó hangfoszlányok, a gombja; a kapcsolótábla karja és főbiztosítéka; ceruza a térképen. */
  tape_noise: { files: one('tape_noise'), group: 'sfx', loop: true, spatial: false },
  tape_wind: { files: one('tape_wind'), group: 'sfx', loop: true, spatial: false },
  tape_click: { files: one('tape_click'), group: 'sfx', loop: false, spatial: true },
  fuse_switch: { files: one('fuse_switch'), group: 'sfx', loop: false, spatial: true },
  fuse_trip: { files: one('fuse_trip'), group: 'sfx', loop: false, spatial: true },
  cart_roll: { files: one('cart_roll'), group: 'sfx', loop: false, spatial: true },
  cart_crash: { files: one('cart_crash'), group: 'sfx', loop: false, spatial: true },
  pencil: { files: one('pencil'), group: 'sfx', loop: false, spatial: false },
  steps_metal: { files: variants('steps_metal', 4), group: 'sfx', loop: false, spatial: false },
  steps_concrete: { files: variants('steps_concrete', 6), group: 'sfx', loop: false, spatial: false },
  /** Az 5. fejezet telefonja: a mechanikus csengő, és ahogy a vonal recsegve megszakad. */
  phone_ring: { files: one('phone_ring'), group: 'sfx', loop: false, spatial: true },
  line_break: { files: one('line_break'), group: 'sfx', loop: false, spatial: false },
  /** Az égő ház (5. fejezet): a tűz távolról és közelről, reccsenő gerenda, Dani köhögése és zihálása a füstben. */
  blaze_far: { files: one('blaze_far'), group: 'ambient', loop: true, spatial: false },
  blaze_near: { files: one('blaze_near'), group: 'ambient', loop: true, spatial: true },
  beam_crack: { files: variants('beam_crack', 3), group: 'sfx', loop: false, spatial: true },
  beam_fall: { files: one('beam_fall'), group: 'sfx', loop: false, spatial: true },
  cough: { files: variants('cough', 4), group: 'voice', loop: false, spatial: false },
  breath_smoke: { files: one('breath_smoke'), group: 'voice', loop: true, spatial: false },
  align_hum: { files: one('align_hum'), group: 'sfx', loop: true, spatial: false },
} as const satisfies Record<string, SoundDef>;

export type SoundId = keyof typeof SOUNDS;

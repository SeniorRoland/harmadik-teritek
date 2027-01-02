import {
  BoxGeometry, type BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, LinearFilter, MathUtils, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, type Object3D, PlaneGeometry, PMREMGenerator, Quaternion, type Scene, type ShaderMaterial, SRGBColorSpace, type Texture, TextureLoader, Vector3, type WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { CHAPTER4, type DoorDef, GROUND, MINE as M, PROBES, TREE } from '../../config';
import { MODELS } from '../../core/assetManifest';
import { CapsuleCollider } from '../../player/CapsuleCollider';
import { BASE_LAYER, LightmapMixer } from '../../render/LightmapMixer';
import { ALIVE, SIGNAL_IDS, SIGNALS } from '../../story/chapter4/puzzles/signals';
import { loftMaterial } from '../atticMaterials';
import { boxesGeometry } from '../boxes';
import { type BulbSlot, litByBulbAt } from '../bulbs';
import { bounced } from '../Cellar';
import { createHalo } from '../characters/CarbideLamp';
import { LoftKit, type LoftKind } from '../decor/LoftKit';
import { Door } from '../Door';
import { fitModel } from '../fitModel';
import { flicker } from '../Fire';
import type { Box } from '../layout';
import { NOISE_GLSL } from '../noise';
import { Plow } from '../Plow';
import { seeded } from '../random';
import { CAR_LIGHT, litByStreet, snowOnTop } from '../streetLight';
import type { Surfaces } from '../surfaces';
import { bareTree, spruce, spruceTrunk } from '../trees';
import { coneMaterial } from '../Village';
import { litByDesk } from './deskLight';
import { Cassette } from './Cassette';
import { gateKeyParts, keyTagTexture } from './gateKey';
import { gateSignTexture, keyTexture, powerTexture, rackTexture, signalTexture, tagTexture, windowSnowTexture } from './labels';
import { LEDGER, ledgerCanvas, markChamber, PAGE_ASPECT } from './ledger';
import { leverParts, Machines } from './Machines';
import { litThroughDoor, openDoorway } from './doorLight';
import { facesOut, ironDoorParts, isEntrance, type Sides } from './ironDoor';
import { closedYaw } from '../openings';
import { createPast1986 } from './Past1986';
import { doorSeal, furnishCompressor, furnishContainer, furnishDispatch, furnishPast, furnishPlant, furnishToday, furnishYard, leafSeal, MINE_MODELS, pieceSolids, pumpsLeaf, signalRow, TAG_BOARD as B } from './pieces';
import { cartBox, COMPRESSOR_ROOM, CONTAINER_ROOM, DISPATCH_ROOM, mineGlass, mineRoad, mineRoom, mineSnow, mineSolids, PLANT_ROOM, plowBoxes, roadSides, type ShellKind } from './plan';
import { mineShell, roadSnow } from './shell';

const L = GROUND.level, LAMP_LAYER = 'lamp';
/** A beltéri csoportok: mindegyik a saját terének a tükröződését kapja. */
export type MineRoom = 'plant' | 'dispatch' | 'container' | 'compressor';
const ROOM_OF: Readonly<Record<MineRoom, string>> = { plant: PLANT_ROOM, dispatch: DISPATCH_ROOM, container: CONTAINER_ROOM, compressor: COMPRESSOR_ROOM };
type MineModel = keyof typeof MINE_MODELS;
const doorRoom = (id: string): MineRoom => (id === 'mine-dispatch' ? 'dispatch' : id === 'mine-container' ? 'container' : id === 'mine-compressor' ? 'compressor' : 'plant');

/** Két nyom a frissen letúrt hóban: a hókotró kerekei. */
function tracked(material: MeshStandardMaterial, key: string): MeshStandardMaterial {
  const { onBeforeCompile } = material, own = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    onBeforeCompile.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute float worn;\nvarying vec3 vTrack;\nvoid main() {\nvTrack = vec3(position.xz, worn);');
    if (!shader.fragmentShader.includes('float vnoise')) shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${NOISE_GLSL}\nvoid main() {`);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying vec3 vTrack;\nvoid main() {')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float tread = 0.5 + 0.5 * smoothstep(-0.2, 0.5, sin(vTrack.x * 34.0)), press = clamp(vTrack.z, 0.0, 1.0) * (0.55 + 0.45 * vnoise(vTrack.xy * vec2(1.3, 6.0)));
        diffuseColor.rgb *= 1.0 - 0.4 * press * tread;`);
  };
  material.customProgramCacheKey = () => `mine-track-${key}-${own}`;
  return material;
}

const cartAt = new Matrix4();
/** Ide kerül annak az ütközése, ami már nincs ott. */
const FAR_BELOW = -100;
/** Mennyire kopott a fal: ma egészen, a múltban alig. */
const WEAR = { value: 1 };
/** Kopott, kétszínű falfesték: alul olajfesték, fölötte meszelés, helyenként lehullva. Csak a függőleges lapokon. */
function painted(material: MeshStandardMaterial): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.uniforms['wear'] = WEAR;
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec4 vWall;\nvoid main() {\nvWall = vec4(position, abs(normal.y));');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `uniform float wear;\nvarying vec4 vWall;\n${NOISE_GLSL}\nvoid main() {`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec2 wallAt = vec2(vWall.x + vWall.z, vWall.y);
        float over = vWall.y > ${(M.plant.upper - 0.02).toFixed(2)} ? vWall.y - ${M.plant.upper.toFixed(2)} : vWall.y, side = 1.0 - step(0.5, vWall.w);
        float blot = fbm(wallAt * vec2(1.4, 0.9)), chip = fbm(wallAt * 0.55 + 5.1) * 0.62 + fbm(wallAt * 5.3) * 0.34 + vnoise(wallAt * 31.0) * 0.05;
        float oil = side * (1.0 - smoothstep(1.42, 1.43, over)), peel = smoothstep(0.585, 0.63, chip + 0.09 * (1.0 - smoothstep(0.0, 0.7, over)) * side), rim = smoothstep(0.55, 0.59, chip + 0.09 * (1.0 - smoothstep(0.0, 0.7, over)) * side) - peel;
        peel *= wear * wear; rim *= wear;
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.82, 0.8, 0.72), diffuseColor.rgb * vec3(0.24, 0.33, 0.28), oil);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.075, 0.06), side * smoothstep(0.018, 0.012, abs(over - 1.43)));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.35 + vec3(0.085, 0.078, 0.066), peel * side);
        diffuseColor.rgb *= 1.0 - 0.3 * rim * side;
        // Beázás a mennyezet alatt, sár és por alul.
        diffuseColor.rgb *= 1.0 - 0.5 * smoothstep(0.42, 0.75, blot) * (0.35 + 0.65 * max(smoothstep(1.7, 3.0, over), 1.0 - side)) * wear - 0.35 * wear * side * (1.0 - smoothstep(0.0, 0.35, over));`);
  };
  material.customProgramCacheKey = () => 'mine-wall';
  return material;
}

/** Bordázott, a széleinél rozsdás konténerlemez. */
function corrugated(material: MeshStandardMaterial): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec4 vWall;\nvoid main() {\nvWall = vec4(position, abs(normal.y));');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `varying vec4 vWall;\n${NOISE_GLSL}\nvoid main() {`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec2 wallAt = vec2(vWall.x + vWall.z, vWall.y);
        float rib = sin(wallAt.x * 22.4), side = 1.0 - step(0.5, vWall.w), fine = 1.0 - smoothstep(0.6, 2.0, fwidth(wallAt.x * 22.4));
        diffuseColor.rgb *= 1.0 + side * fine * (0.28 * smoothstep(-0.35, 0.35, rib) - 0.2 - 0.35 * exp(-rib * rib * 40.0));
        float rust = smoothstep(0.62, 0.8, fbm(wallAt * vec2(3.0, 0.8)) + 0.28 * (1.0 - smoothstep(0.0, 0.4, vWall.y - ${L.toFixed(2)})) + 0.15 * smoothstep(2.0, 2.4, vWall.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.05, 0.025), rust * 0.8);`);
  };
  material.customProgramCacheKey = () => 'mine-steel';
  return material;
}

/** Poros, foltos beton. */
function dusty(material: MeshStandardMaterial): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec3 vWall;\nvoid main() {\nvWall = position;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `varying vec3 vWall;\n${NOISE_GLSL}\nvoid main() {`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.5 + 0.55 * fbm(vWall.xz * 0.8 + vWall.y) + 0.25 * vnoise(vWall.xz * 9.0 + vWall.y) - 0.12 * vnoise(vWall.xz * 43.0);');
  };
  material.customProgramCacheKey = () => 'mine-concrete';
  return material;
}

/** Kormos, a tövénél fehérre fagyott tégla. */
function sooty(material: MeshStandardMaterial): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec3 vWall;\nvoid main() {\nvWall = position;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `varying vec3 vWall;\n${NOISE_GLSL}\nvoid main() {`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec2 wallAt = vec2(vWall.x + vWall.z, vWall.y);
        diffuseColor.rgb *= 0.95 - 0.5 * fbm(wallAt * vec2(0.8, 0.35)) - 0.15 * vnoise(wallAt * vec2(5.0, 0.7));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.54, 0.6), (1.0 - smoothstep(0.0, 0.35 + 0.35 * vnoise(wallAt * 1.7), vWall.y - ${L.toFixed(2)})) * 0.75 * (0.6 + 0.4 * vnoise(wallAt * 7.0)));`);
  };
  material.customProgramCacheKey = () => 'mine-brick';
  return material;
}

/** A 4. fejezet helyszíne: erdei út, üzemudvar, épületek. Megjelenítő nélkül is felépül, a képeket és a modelleket a `load` hozza. */
export class Mine {
  readonly object = new Group();
  readonly doors: Door[];
  /** A kompresszorház ajtaja, és a jelek melletti pöttyök. */
  private readonly shelter: Door;
  private rod: Mesh | undefined;
  private readonly dots: InstancedMesh;
  /** Minden, ami nem mozog. */
  readonly solid: CapsuleCollider;
  /** A kapu láthatatlan zárja: aki átment rajta, nem fordulhat vissza. */
  readonly barrier: CapsuleCollider;
  readonly colliders: CapsuleCollider[];
  /** Karbidfény a fák közt (SPEC-4 8.1). */
  wanderer: ReturnType<typeof createHalo> | undefined;
  /** Karbidfény az aknatoronynál. */
  towerLight: ReturnType<typeof createHalo> | undefined;
  /** Ottó kazettája és a táró kulcsa a konténerben. */
  readonly cassette: Cassette;
  readonly gateKey = new Group();
  /** Ennyiszer lobog jobban a tűz. */
  flare = 1;
  /** Az első csille: a helyéről elszabadul, az ütközése vele megy. */
  private readonly cart = new Group();
  /** Az álló hókotró ütközése, és ott van-e még. */
  private readonly plowCollider = new CapsuleCollider(boxesGeometry(plowBoxes()));
  private plowHere = true;
  plow: Plow | undefined;
  private readonly cartCollider = new CapsuleCollider(boxesGeometry([cartBox(0)]));
  private readonly road = new Group();
  private readonly rooms: Record<MineRoom, { group: Group; materials: MeshStandardMaterial[] }>;
  /** A fénytérképes felületek a saját terük szerint. */
  private readonly shells = new Map<ShellKind | 'ground', MeshStandardMaterial>();
  private readonly glass = new MeshStandardMaterial({ color: 0x1b2430, roughness: 0.12, transparent: true, opacity: 0.2, depthWrite: false, name: 'mineGlass' });
  private readonly cone = coneMaterial();
  private readonly lampGlow: Group;
  /** A neoncső és a kályha közvetlen fénye a konténer tárgyain. */
  private readonly inside: BulbSlot;
  /** A folyosó és a lámpakamra izzói: csak a múltban égnek. */
  private readonly old: BulbSlot;
  private readonly past: { group: Group; second: Mesh };
  private readonly today = new Group();
  /** Karok, magnó, asztali lámpa, a gépház ajtaja. */
  readonly machines: Machines;
  /** A falitérkép képe: a helyes kamrára ceruzajel kerül. */
  private chart: { canvas: HTMLCanvasElement; map: CanvasTexture; marked: boolean } | undefined;
  private inPast = false;
  private readonly ember = new MeshBasicMaterial({ color: M.stove.color });
  private stoveHalo: ReturnType<typeof createHalo> | undefined;
  private loading: Promise<void> | undefined;
  private mixer: LightmapMixer | undefined;
  private time = 0;
  private lampOn = true;

  constructor(private readonly surfaces: Surfaces) {
    const { object } = this;
    object.name = 'mine';
    const { neon: N, stove: S } = M;
    this.inside = { position: { value: [new Vector3(N.x, 2.2, N.z), new Vector3(S.x - 0.35, S.y, S.z)] }, color: { value: [new Color(N.color).multiplyScalar(N.intensity), new Color(S.color).multiplyScalar(S.intensity)] } };
    this.old = { position: { value: M.corridor.past.bulbs.map(([x, y, z]) => new Vector3(x, y, z)) }, color: { value: [new Color(0), new Color(0)] } };
    this.past = createPast1986();
    this.past.group.visible = false;
    this.today.name = 'mine:today';
    this.rooms = { plant: this.room('plant'), dispatch: this.room('dispatch'), container: this.room('container'), compressor: this.room('compressor') };
    this.rooms.plant.group.add(this.past.group, this.today);
    this.shell();
    this.furnish();
    this.dots = this.signalDots();
    this.machines = this.moving();
    this.cassette = this.office();
    this.forest();
    this.doors = M.doors.map((d) => this.door(d));
    this.shelter = this.doors.find((d) => d.id === 'mine-compressor')!;
    // A lámpaoszlop fénye: kúp a hóesésben, izzó búra, fényudvar.
    this.lampGlow = this.lamp();
    const models = (Object.keys(MINE_MODELS) as MineModel[]).filter((id) => id !== 'mineCart' && id !== 'tapeRecorder').flatMap((id) => MINE_MODELS[id].map(({ x, y, z, yawDeg }): Box => {
      const [w, h, d] = MODELS[id].size, turned = Math.abs(Math.sin(MathUtils.degToRad(yawDeg))) > 0.7, [hx, hz] = turned ? [d / 2, w / 2] : [w / 2, d / 2], shrink = id === 'officeChair' ? 0.72 : 1;
      return { x0: x - hx * shrink, x1: x + hx * shrink, y0: y, y1: y + h, z0: z - hz * shrink, z1: z + hz * shrink };
    }));
    this.solid = new CapsuleCollider(withSides(boxesGeometry([...mineSolids(), ...pieceSolids(), ...models])));
    const { gate: G } = M, half = G.width / 2 + 0.3;
    this.barrier = new CapsuleCollider(boxesGeometry([{ x0: G.x - 0.4, x1: G.x - 0.1, y0: L, y1: L + 2.5, z0: G.z - half, z1: G.z + half }]));
    this.cart.name = 'runawayCart';
    this.object.add(this.cart);
    this.moveCart(M.rails.carts[0][0]);
    this.colliders = [this.solid, this.cartCollider, this.plowCollider, ...this.doors.map((d) => d.collider)];
  }

  private room(name: MineRoom): { group: Group; materials: MeshStandardMaterial[] } {
    const group = new Group();
    group.name = `mine:${name}`;
    this.object.add(group);
    return { group, materials: [] };
  }
  private mesh(to: Object3D, geometry: BufferGeometry, material: MeshStandardMaterial | MeshBasicMaterial, name: string, shadow = true): Mesh {
    const m = new Mesh(geometry, material);
    m.name = name;
    m.castShadow = shadow;
    m.receiveShadow = true;
    to.add(m);
    return m;
  }

  private shell(): void {
    const { surfaces: s, shells } = this, { shell, ground } = mineShell();
    const materials: Record<ShellKind, MeshStandardMaterial> = {
      brick: sooty(s.variant('brick', 0xb39a8e)), plaster: litThroughDoor(this.lit(painted(s.variant('plaster', 0xd6d0c0)))), concrete: litThroughDoor(this.lit(dusty(s.variant('plaster', 0x9a968c)))),
      steel: corrugated(s.variant('plaster', 0x9db3b0)), panel: s.variant('planks', 0xe6d9c2), snow: s.variant('snow'),
    };
    for (const { kind, geometry } of shell) { shells.set(kind, materials[kind]); this.mesh(this.object, geometry, materials[kind], `mine:${kind}`); }
    const snow = tracked(s.variant('snow'), 'yard');
    shells.set('ground', snow);
    this.mesh(this.object, ground, snow, 'mine:ground', false);
    this.mesh(this.object, boxesGeometry(mineGlass()), this.glass, 'mine:glass', false).receiveShadow = false;

    this.road.name = 'mine:road';
    this.object.add(this.road);
    const track = tracked(s.outdoor('snow'), 'road'), { x0, x1, segment } = M.road;
    for (let x = x0; x < x1 - 1; x += segment) this.mesh(this.road, roadSnow(x, x + segment), track, 'mine:track', false);
  }

  /** A jó jel melletti pöttyök közül ennyi látszik. */
  lightDots(count: number): void { this.dots.count = count; this.dots.visible = count > 0; }
  get shownDots(): number { return this.dots.count; }
  private signalDots(): InstancedMesh {
    const { x, w, dots: D } = M.signals, dots = new InstancedMesh(new CircleGeometry(D.radius, 16), new MeshBasicMaterial({ color: new Color(...D.color) }), 6), { alive } = SIGNALS, place = new Matrix4();
    let at = x - w / 2 + D.x, i = 0;
    for (const group of alive) { for (let k = 0; k < group; k++, at += D.step) dots.setMatrixAt(i++, place.makeTranslation(at, signalRow(SIGNAL_IDS.indexOf(ALIVE)), M.compressor.z0 + M.compressor.wall + 0.006)); at += D.gap; }
    dots.name = 'signalDots'; dots.count = 0; dots.visible = false; dots.frustumCulled = false;
    this.rooms.compressor.group.add(dots);
    return dots;
  }

  /** Egy készlet hálói a szobájába. */
  private put(kit: LoftKit, room: MineRoom, dust: number, to?: Group): void {
    const { group, materials } = this.rooms[room];
    for (const [kind, geometry] of kit.merged()) {
      const m = loftMaterial(this.surfaces, kind, dust);
      if (room === 'container') litByBulbAt(m, this.inside); else if (room === 'plant') this.lit(m); else if (room === 'dispatch') litByDesk(bounced(m)); else litThroughDoor(bounced(m));
      materials.push(m);
      this.mesh(to ?? group, geometry, m, `mine:${room}:${kind}`);
    }
  }

  /** Az üzemépület földszintjének anyagai: a telefon derengése, és a múltban az izzók fénye. */
  private lit<T extends MeshStandardMaterial>(m: T): T { bounced(m); litByBulbAt(m, this.old); return litByDesk(m); }

  private furnish(): void {
    const kit = (seed: number, fill: (k: LoftKit) => void) => { const k = new LoftKit(seed); fill(k); return k; };
    this.put(kit(301, furnishPlant), 'plant', 0.4);
    this.put(kit(326, furnishToday), 'plant', 0.4, this.today);
    this.put(kit(327, furnishPast), 'plant', 0.1, this.past.group);
    this.put(kit(322, (k) => { furnishDispatch(k); doorSeal(k); }), 'dispatch', 0.42);
    this.put(kit(317, furnishContainer), 'container', 0.12);
    this.put(kit(309, furnishCompressor), 'compressor', 0.4);

    // Az udvar tárgyai a lámpa és az éjszakai ég fényében állnak, a tetejükön hó van.
    for (const [kind, geometry] of kit(1986, furnishYard).merged()) {
      const material = this.outdoor(kind);
      this.mesh(this.object, geometry, material, `mine:yard:${kind}`);
    }
    const { neon: N, stove: S, container: C } = M, group = this.rooms.container.group;
    const tube = new Mesh(new CylinderGeometry(0.016, 0.016, N.length, 10).rotateZ(Math.PI / 2).translate(N.x, C.ceiling - 0.075, N.z), new MeshBasicMaterial({ color: new Color(N.color).multiplyScalar(N.glow) }));
    const fire = new Mesh(new BoxGeometry(0.012, 0.24, 0.26).translate(S.x - 0.203, 0.38, S.z), this.ember);
    tube.name = 'neon';
    fire.name = 'ember';
    group.add(tube, fire);
  }

  private moving(): Machines {
    const lever = new Group(), kit = new LoftKit(16), leaf = new LoftKit(85), { plant, dispatch } = this.rooms;
    leverParts((geometry, color) => kit.add('gloss', geometry, color));
    this.put(kit, 'plant', 0.1, lever);
    const machines = new Machines(lever);
    plant.group.add(machines.levers);
    dispatch.group.add(machines.desk, machines.counter);
    pumpsLeaf(leaf);
    for (const [kind, geometry] of leaf.merged()) this.mesh(machines.pumps, geometry, this.outdoor(kind), 'mine:pumpsDoor');
    this.object.add(machines.pumps);
    return machines;
  }

  /** Ami a konténerben elvehető vagy nyitható. */
  private office(): Cassette {
    const { group, materials } = this.rooms.container, made = new Map<LoftKind, MeshStandardMaterial>(), { gateKey } = M.office, { surfaces } = this, inside = this.inside;
    const use = (kind: LoftKind) => { let m = made.get(kind); if (!m) { made.set(kind, m = loftMaterial(surfaces, kind, 0.05)); litByBulbAt(m, inside); materials.push(m); } return m; };
    const cassette = new Cassette(use), key = new LoftKit(1951);
    for (const m of cassette.materials) { litByBulbAt(m, inside); materials.push(m); }
    gateKeyParts(key);
    for (const [kind, geometry] of key.merged()) this.mesh(this.gateKey, geometry, use(kind), `mine:gateKey:${kind}`);
    this.gateKey.name = 'gateKey';
    this.gateKey.position.set(gateKey.x, gateKey.y, gateKey.z);
    group.add(cassette.object, this.gateKey);
    return cassette;
  }

  /** Az udvaron áll a hókotró, vagy már elment. */
  setPlow(here: boolean): void {
    this.plowHere = here;
    this.plowCollider.setTransform(cartAt.makeTranslation(0, here ? 0 : FAR_BELOW, 0));
    if (here) this.plow?.rest(M.plow); else this.plow?.hide();
  }
  /** Elindul: innen a `Plow` két köre állja a játékos útját. */
  freePlow(): void { this.plowHere = false; this.plowCollider.setTransform(cartAt.makeTranslation(0, FAR_BELOW, 0)); }

  /** Az első csille közepe az X tengelyen. */
  get cartX(): number { return this.cart.position.x; }
  moveCart(x: number): void {
    this.cart.position.x = x;
    this.cartCollider.setTransform(cartAt.makeTranslation(x, 0, 0));
  }

  private outdoor(kind: LoftKind): MeshStandardMaterial {
    const { surfaces: s } = this;
    let m: MeshStandardMaterial;
    if (kind === 'gloss') m = s.paint(new MeshStandardMaterial({ roughness: 0.3, name: 'mine-gloss' }));
    else { m = s.outdoor(kind); litByStreet(m, 'street-top', snowOnTop(0.75, 0.95)); }
    m.vertexColors = true;
    return m;
  }

  /** Egy ajtó benti oldala a helyiség fényét és tükröződését kapja. */
  private shaded(inner: MeshStandardMaterial, room: MineRoom): void {
    if (room === 'container') litByBulbAt(inner, this.inside); else if (room === 'plant') this.lit(inner); else litByDesk(bounced(inner));
    this.rooms[room].materials.push(inner);
  }

  private door(def: DoorDef): Door {
    const { id } = def, { surfaces: s } = this, room = doorRoom(id);
    const iron = def.outside !== undefined, color = room === 'container' ? 0xa9b4ae : iron ? 0x5f7066 : 0x8b9a86, inner = s.variant(iron ? 'iron' : 'timber', color);
    this.shaded(inner, room);
    const door = new Door(def, inner, iron ? s.outdoor('plaster', color) : undefined);
    // Merevítők vagy betétek a lapon; a helyük a zsanértól számít.
    const parts: Box[] = [], w = def.width - 0.02, h = def.height, t = 0.02;
    for (const side of [-1, 1]) {
      const z0 = side > 0 ? t : -t - 0.014, z1 = z0 + 0.014;
      if (iron) for (const y of [0.12, h / 2 - 0.05, h - 0.24]) parts.push({ x0: 0.03, x1: w - 0.05, y0: y, y1: y + 0.09, z0, z1 });
      else for (const [y0, y1] of [[0.16, 0.86], [1.04, h - 0.14]] as const) for (const [x0, x1] of [[0.1, 0.13], [w - 0.17, w - 0.14]] as const) { parts.push({ x0, x1, y0, y1, z0, z1 }); parts.push({ x0: 0.1, x1: w - 0.14, y0: x0 < 0.2 ? y0 : y1 - 0.03, y1: x0 < 0.2 ? y0 + 0.03 : y1, z0, z1 }); }
    }
    this.mesh(door.object, boxesGeometry(parts), inner, 'rib');
    if (id === 'mine-compressor') this.addBolt(door, w, room);
    if (id === 'mine-dispatch') { const k = new LoftKit(328); leafSeal(k); this.put(k, room, 0.1, door.object); }
    this.object.add(door.object);
    return door;
  }

  /** Retesz a lap belső oldalán: lemez két füllel, benne csúszó rúd fogóval. */
  private addBolt(door: Door, w: number, room: MineRoom): void {
    const { y, length: l, thick: t, edge, color } = M.bolt, steel = litThroughDoor(bounced(this.surfaces.variant('iron', color))), x1 = w - edge, x0 = x1 - l, z1 = -M.ironDoor.thick / 2 - 0.006, mid = z1 - 0.012 - t / 2;
    this.rooms[room].materials.push(steel);
    this.mesh(door.object, boxesGeometry([
      { x0: x0 + 0.05, x1, y0: y - 0.035, y1: y + 0.035, z0: z1 - 0.005, z1: z1 + 0.012 },
      ...[x0 + 0.08, x1 - 0.045].map((x) => ({ x0: x, x1: x + 0.028, y0: y - t, y1: y + t, z0: mid - t * 0.9, z1 })),
    ]), steel, 'bolt-plate');
    this.rod = this.mesh(door.object, boxesGeometry([
      { x0, x1: x1 - 0.01, y0: y - t / 2, y1: y + t / 2, z0: mid - t / 2, z1: mid + t / 2 },
      { x0: x0 + 0.01, x1: x0 + 0.03, y0: y - 0.055, y1: y + t / 2, z0: mid - t, z1: mid + t / 2 },
    ]), steel, 'bolt');
  }

  /** Fenyves az út két oldalán és az udvar körül. */
  private forest(): void {
    const { surfaces: s, road } = this, { road: R, yard: Y } = M;
    const bark = litByStreet(s.outdoor('bark'), 'street-bark', snowOnTop(0.42, 0.85)), snow = s.outdoor('snow');
    const firs = [spruce(11), spruce(12)], trunk = spruceTrunk(), bare = bareTree(5, TREE.sparse), heap = new CylinderGeometry(0.14, 0.8, 0.24, 14, 2);
    const rnd = seeded(1986), q = new Quaternion(), at = new Vector3(), size = new Vector3(), up = new Vector3(0, 1, 0);
    const stand = (spots: readonly (readonly [number, number])[], to: Group) => {
      const lists: Matrix4[][] = [[], [], [], []];
      spots.forEach(([x, z], i) => {
        const scale = 0.75 + rnd() * 0.8, leafless = i % 9 === 4;
        const m = new Matrix4().compose(at.set(x, L + mineSnow(x, z) - 0.06, z), q.setFromAxisAngle(up, rnd() * 6.28), size.setScalar(leafless ? scale * 0.95 : scale));
        lists[leafless ? 2 : rnd() < 0.5 ? 0 : 1]!.push(m);
        lists[3]!.push(m);
      });
      const grow = (geometry: BufferGeometry, material: MeshStandardMaterial, list: Matrix4[], name: string) => {
        if (!list.length) return;
        const mesh = new InstancedMesh(geometry, material, list.length);
        list.forEach((t, i) => mesh.setMatrixAt(i, t));
        mesh.name = name;
        to.add(mesh);
      };
      grow(firs[0]!, s.needles, lists[0]!, 'mine:spruce');
      grow(firs[1]!, s.needles, lists[1]!, 'mine:spruce');
      grow(trunk, bark, [...lists[0]!, ...lists[1]!], 'mine:trunk');
      grow(bare, bark, lists[2]!, 'mine:bare');
      grow(heap, snow, lists[3]!, 'mine:heap');
    };
    for (let x0 = R.x0; x0 < Y.x0 - 4; x0 += R.segment) stand(Array.from({ length: R.trees }, (_, i): [number, number] => {
      const x = x0 + ((i + rnd()) / R.trees) * Math.min(R.segment, Y.x0 - 3 - x0);
      return [x, mineRoad(x) + (i % 2 ? 1 : -1) * (R.treesFrom + rnd() ** 1.6 * 19)];
    }), road);
    // Az udvar kerítésén túl oldalanként egy csoport.
    const edge = (n: number, place: (u: number, d: number) => [number, number]) => { const g = new Group(); g.name = 'mine:edge'; this.object.add(g); stand(Array.from({ length: n }, (_, i) => place((i + rnd()) / n, 2.4 + rnd() ** 1.5 * 11)), g); };
    edge(26, (u, d) => [Y.x0 - 2 + u * (Y.x1 - Y.x0 + 6), Y.z0 - d]);
    edge(26, (u, d) => [Y.x0 - 2 + u * (Y.x1 - Y.x0 + 6), Y.z1 + d]);
    edge(18, (u, d) => [Y.x1 + d, Y.z0 + u * (Y.z1 - Y.z0)]);
  }

  private lamp(): Group {
    const { lamp: P } = M, g = new Group(), y = L + P.height, z = P.z + P.arm;
    const bulb = new Mesh(new CylinderGeometry(0.2, 0.17, 0.06, 18).translate(P.x, y, z), new MeshBasicMaterial({ color: new Color(P.color).multiplyScalar(P.glow) }));
    const cone = new InstancedMesh(new CylinderGeometry(0.2, 4.4, P.height, 40, 6, true).translate(0, -P.height / 2, 0), this.cone as ShaderMaterial, 1);
    cone.setMatrixAt(0, new Matrix4().makeTranslation(P.x, y, z));
    (this.cone.uniforms['color']!.value as Color).set(P.color);
    cone.frustumCulled = false;
    bulb.name = 'lampBulb';
    cone.name = 'lampCone';
    g.name = 'mine:lamp';
    g.add(bulb, cone);
    this.object.add(g);
    return g;
  }

  /** A modellek és a fénytérkép; hiányzó fájl helyére szürke doboz, illetve pótfény kerül. Ismételt hívása ártalmatlan. */
  load(renderer: WebGLRenderer): Promise<void> { return this.loading ??= this.fetch(renderer); }

  /** Fényudvarok: képet rajzolnak, ezért csak a játékban készülnek el. */
  private addHalos(): void {
    const { lamp: P, stove: S, neon: N, wanderer: W } = { ...M, wanderer: CHAPTER4.wanderer };
    const lamp = createHalo(P.color, P.halo), stove = this.stoveHalo = createHalo(S.color, S.halo), light = this.wanderer = createHalo(W.color, W.halo);
    lamp.position.set(P.x, L + P.height - 0.05, P.z + P.arm);
    lamp.material.opacity = 0.55;
    stove.position.set(S.x - 0.26, S.y, S.z);
    // A konténer ablaka havas, de belátni rajta; a havat átvilágítja a neon.
    const { container: W0 } = M.windows, pane = new Mesh(new PlaneGeometry(W0.x1 - W0.x0, W0.y1 - W0.y0), new MeshBasicMaterial({ map: windowSnowTexture(), color: new Color(N.color).multiplyScalar(N.window.snow), transparent: true, depthWrite: false, side: DoubleSide }));
    pane.position.set((W0.x0 + W0.x1) / 2, (W0.y0 + W0.y1) / 2, M.container.z0 + 0.005);
    pane.rotation.y = Math.PI;
    pane.name = 'mineWindowSnow';
    this.object.add(pane);
    light.name = 'wanderer';
    light.visible = false;
    const tower = this.towerLight = createHalo(W.color, CHAPTER4.chase.lamp.halo);
    tower.name = 'towerLight';
    tower.visible = false;
    this.object.add(tower);
    this.lampGlow.add(lamp);
    this.rooms.container.group.add(stove);
    this.object.add(light);
  }

  /** A kapu táblája és a biléták számai. */
  private addLabels(): void {
    const { sign: G } = M.gate, sign = new Mesh(new PlaneGeometry(...G.size), litByStreet(new MeshStandardMaterial({ map: gateSignTexture(), roughness: 0.8, name: 'gateSign' })));
    sign.position.set(G.x, L + G.y, G.z);
    sign.rotation.y = -Math.PI / 2;
    sign.name = 'gateSign';
    this.object.add(sign);
    const { corridor: O, keys: Q, books, plant: P } = M, group = this.rooms.plant.group, sheet = (name: string, w: number, h: number, map: Texture, to: Group, roughness = 0.9) => {
      const m = new Mesh(new PlaneGeometry(w, h), this.lit(new MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness, name })));
      m.name = name; m.receiveShadow = true;
      this.rooms[to === this.rooms.dispatch.group ? 'dispatch' : 'plant'].materials.push(m.material);
      to.add(m);
      return m;
    };
    for (const past of [false, true]) sheet('mineTags', B.w, B.h, tagTexture(past), past ? this.past.group : this.today).position.set(B.x, B.y + B.h / 2, B.z + 0.0335);
    sheet('rackNumbers', O.rack.w, O.rack.h + 0.022, rackTexture(), group).position.set(O.rack.x, O.rack.y + (O.rack.h - 0.022) / 2, B.z + O.rack.depth + 0.0055);
    const keys = sheet('keyLabels', Q.w, Q.h, keyTexture(), group);
    keys.position.set(P.lampRoom - P.partition / 2 - 0.0165, Q.y + Q.h / 2, Q.z);
    keys.rotation.y = -Math.PI / 2;
    // A nyitott könyvek: észak felől nézve a jobb lapon az írás, a bal lap a tükörképe felismerhetetlenül halványan.
    for (const id of ['lampBook', 'guardBook', 'eventLog'] as const) {
      const { x, y, z, yawDeg } = books[id], w = books.page, map = new CanvasTexture(ledgerCanvas(id, 1024)), page = sheet(id, w - 0.004, w / PAGE_ASPECT, map, id === 'eventLog' ? this.rooms.dispatch.group : group), a = MathUtils.degToRad(yawDeg);
      map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
      page.rotation.set(-Math.PI / 2, 0, Math.PI + a);
      page.position.set(x - Math.cos(a) * (w / 2), y + 0.0212, z + Math.sin(a) * (w / 2));
    }
    const { power: F, map: A } = M, board = sheet('powerLabels', F.w, F.h, powerTexture(), group), canvas = ledgerCanvas('mineMap', 1400), map = new CanvasTexture(canvas), chart = sheet('mineMap', A.w, A.h, map, this.rooms.dispatch.group);
    board.position.set(F.x - F.depth - 0.0025, F.y + F.h / 2, F.z);
    board.rotation.y = -Math.PI / 2;
    map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
    chart.position.set(P.upperFrom + P.wall + 0.0345, A.y, A.z);
    chart.rotation.y = Math.PI / 2;
    this.chart = { canvas, map, marked: false };
    // A konténer iratai és a kulcs bilétája.
    const { office: J } = M, inside = (name: string, w: number, h: number, picture: Texture, to: Group) => {
      const m = new Mesh(new PlaneGeometry(w, h), new MeshStandardMaterial({ map: picture, color: 0xb9b2a4, roughness: 0.9, name }));
      litByBulbAt(m.material, this.inside); m.name = name; m.receiveShadow = true; this.rooms.container.materials.push(m.material); to.add(m);
      return m;
    };
    for (const [id, at] of [['floodPlan', J.plan], ['defector', J.defector]] as const) {
      const picture = new CanvasTexture(ledgerCanvas(id, 1024)), page = inside(id, at.w, at.w / LEDGER[id].aspect, picture, this.rooms.container.group);
      picture.colorSpace = SRGBColorSpace; picture.anisotropy = 8;
      page.rotation.set(-Math.PI / 2, 0, MathUtils.degToRad(at.yawDeg));
      page.position.set(at.x, at.y, at.z);
    }
    const tag = inside('keyTag', 0.062, 0.026, keyTagTexture(), this.gateKey);
    tag.rotation.y = Math.PI;
    tag.position.set(0, -0.148, -0.0135);
    this.cassette.drawLabels();
    const { signals: Z, compressor: Y } = M, signs = new Mesh(new PlaneGeometry(Z.w, Z.h), litThroughDoor(bounced(new MeshStandardMaterial({ map: signalTexture(), transparent: true, depthWrite: false, roughness: 0.95, name: 'signals' }))));
    signs.name = 'signals'; signs.receiveShadow = true;
    signs.position.set(Z.x, Z.y + Z.h / 2, Y.z0 + Y.wall + 0.004);
    this.rooms.compressor.materials.push(signs.material);
    this.rooms.compressor.group.add(signs);
  }

  private async fetch(renderer: WebGLRenderer): Promise<void> {
    const plow = this.plow = new Plow(this.surfaces);
    this.object.add(plow.object);
    this.addHalos();
    this.addLabels();
    const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), missing: string[] = [], url = (file: string) => import.meta.env.BASE_URL + file;
    const maps = new Map<string, Texture>();
    await Promise.all([
      ...(Object.keys(MINE_MODELS) as MineModel[]).map(async (id) => {
        const { file } = MODELS[id];
        let model: Object3D | undefined;
        try { model = (await gltf.loadAsync(url(file))).scene; } catch { missing.push(file); }
        this.attach(id, model);
      }),
      ...M.lightmap.layers.map(async (layer) => {
        const file = `textures/lightmap_mine_${layer}.webp`;
        try {
          const map = await new TextureLoader().loadAsync(url(file));
          map.colorSpace = SRGBColorSpace;
          map.generateMipmaps = false;
          map.minFilter = LinearFilter;
          maps.set(layer, map);
        } catch { missing.push(file); }
      }),
      (async () => {
        const { file } = MODELS.mineDoor;
        try { this.hang((await gltf.loadAsync(url(file))).scene); } catch { missing.push(file); }
      })(),
      plow.load(),
    ]);
    this.setPlow(this.plowHere);
    if (missing.length) console.warn(`Hiányzó fájlok, helyettesítő látvánnyal: ${missing.join(', ')}`);
    if (!maps.has(BASE_LAYER)) return;
    this.mixer = new LightmapMixer(maps, M.lightmap.fill);
    for (const m of this.shells.values()) { m.lightMap = this.mixer.texture; m.lightMapIntensity = M.lightmap.range * Math.PI; m.needsUpdate = true; }
    this.setLamp(renderer, this.lampOn);
  }

  /** A bejáratok fémajtaja: a kinti oldala az éjszaka fényét kapja, a benti a helyiségét. */
  private hang(model: Object3D): void {
    const { surfaces: s } = this;
    let source: MeshStandardMaterial | undefined;
    model.traverse((o) => { if (o instanceof Mesh) source ??= o.material as MeshStandardMaterial; });
    const out = source!.clone();
    out.name = 'mine-door';
    s.paint(out, snowOnTop(0.8, 1));
    for (const door of this.doors.filter((d) => isEntrance(d.def))) {
      const { def } = door, room = doorRoom(def.id), inner = source!.clone(), front = facesOut(def);
      this.shaded(inner, room);
      // Gábor zseblámpája a tok és a lap résén is átszűrődik.
      if (door === this.shelter) litThroughDoor(inner);
      const { leaf, frame } = ironDoorParts(def, model, M[room as 'plant' | 'container' | 'compressor'].wall), group = new Group();
      const hung = (g: Sides, name: string) => (['front', 'back'] as const).map((side) => {
        const mesh = new Mesh(g[side], (side === 'front') === front ? out : inner);
        mesh.name = `${name}:${side}`;
        mesh.castShadow = mesh.receiveShadow = true;
        return mesh;
      });
      const rib = door.object.getObjectByName('rib') as Mesh;
      rib.removeFromParent();
      rib.geometry.dispose();
      door.attach(hung(leaf, 'leaf'));
      group.name = `frame:${def.id}`;
      group.position.set(def.x, def.y ?? 0, def.z);
      group.rotation.y = closedYaw(def);
      group.add(...hung(frame, 'frame'));
      this.object.add(group);
    }
  }

  /** Az udvari lámpa be- és kikapcsolása. */
  setLamp(renderer: WebGLRenderer, on: boolean): void {
    this.lampOn = on;
    this.lampGlow.visible = on;
    this.mixer?.mix(renderer, new Set(on ? [LAMP_LAYER] : []));
    this.shine(this.object.visible);
  }
  /** A lámpa a kinti anyagok közös fénye: a házban és a prológusban nem ég. */
  shine(here: boolean): void { const { lamp: P } = M; CAR_LIGHT.yardLamp.value.set(P.x, L + P.height, P.z + P.arm, here && this.lampOn ? P.intensity : 0); }

  private attach(id: MineModel, model: Object3D | undefined): void {
    const { size, front = 0 } = MODELS[id] as { size: readonly [number, number, number]; front?: number }, [w, h, d] = size;
    MINE_MODELS[id].forEach(({ x, y, z, yawDeg }, i) => {
      const cart = id === 'mineCart', room: MineRoom = i === 0 && id !== 'tapeRecorder' ? 'container' : 'dispatch', made = new Map<MeshStandardMaterial, MeshStandardMaterial>();
      const source = model ? model.clone(true) : new Mesh(boxesGeometry([{ x0: -w / 2, x1: w / 2, y0: 0, y1: h, z0: -d / 2, z1: d / 2 }]), new MeshStandardMaterial({ color: 0x858585, name: 'missing' }));
      source.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const own = o.material as MeshStandardMaterial, material = made.get(own) ?? own.clone();
        if (!made.has(own)) {
          made.set(own, material);
          if (id === 'tapeRecorder') material.name = own.name;
          if (cart) { material.name = 'mineCart'; this.surfaces.paint(material, snowOnTop(0.8, 1)); } else { if (room === 'container') litByBulbAt(material, this.inside); else litByDesk(bounced(material)); this.rooms[room].materials.push(material); }
        }
        o.material = material;
        o.castShadow = o.receiveShadow = true;
      });
      const placed = fitModel(source, size, front);
      const runaway = cart && i === 0;
      placed.position.set(runaway ? 0 : x, y, z);
      placed.rotation.y = MathUtils.degToRad(yawDeg);
      placed.name = `mine:${id}`;
      (runaway ? this.cart : cart ? this.object : this.rooms[room].group).add(placed);
      if (id === 'tapeRecorder') this.machines.attach(placed);
    });
  }

  /** Minden tér a saját megvilágított környezetéből kapja a tükröződését; a kinti az éjszakai égből. */
  capture(renderer: WebGLRenderer, scene: Scene, sky: Texture | undefined): ReadonlyMap<string, Texture> {
    for (const r of Object.values(this.rooms)) r.group.visible = true;
    const pmrem = new PMREMGenerator(renderer), { probes: P } = M, use = (m: MeshStandardMaterial, map: Texture, level: number) => { if (!m.envMap) m.needsUpdate = true; m.envMap = map; m.envMapIntensity = level; };
    const maps = (Object.keys(this.rooms) as MineRoom[]).map((id) => [id, pmrem.fromScene(scene, PROBES.blur, 0.1, 40, { position: new Vector3(P[id].x, P[id].y, P[id].z), size: PROBES.size }).texture] as const);
    pmrem.dispose();
    for (const [id, map] of maps) for (const m of this.rooms[id].materials) use(m, map, id === 'container' ? P.lit : P.dark);
    const room = new Map(maps);
    for (const kind of ['plaster', 'concrete'] as const) use(this.shells.get(kind)!, room.get('plant')!, PROBES.surfaceIntensity);
    use(this.shells.get('panel')!, room.get('container')!, PROBES.surfaceIntensity);
    if (sky) { for (const kind of ['brick', 'steel', 'snow', 'ground'] as const) use(this.shells.get(kind)!, sky, PROBES.surfaceIntensity); use(this.glass, sky, 0.5); for (const m of this.surfaces.outside) use(m, sky, m.lightMap ? PROBES.surfaceIntensity : 1); }
    return new Map(maps.map(([id, map]) => [ROOM_OF[id], map]));
  }

  /** Mi látszhat innen: a bútorok csak a közelből, az út fái az udvar belsejéből nem. */
  view({ x, y, z }: { x: number; y: number; z: number }): void {
    const { rooms } = this, here = mineRoom(x, z, y - 1.4), out = here === undefined, near = (px: number, pz: number, d: number) => Math.hypot(x - px, z - pz) < d;
    this.road.visible = x < M.yard.x0 + 24 && (out || here === DISPATCH_ROOM);
    rooms.plant.group.visible = here === PLANT_ROOM || here === DISPATCH_ROOM || (out && near(290, -10, 15));
    this.past.group.visible = this.inPast;
    this.today.visible = !this.inPast;
    rooms.dispatch.group.visible = here === DISPATCH_ROOM || here === PLANT_ROOM || (out && near(293.5, -10, 24));
    rooms.container.group.visible = here !== PLANT_ROOM && here !== COMPRESSOR_ROOM && near(290, 13, 34);
    rooms.compressor.group.visible = here === COMPRESSOR_ROOM || (out && near(316, 2, 14));
  }

  /** Ceruzajel a falitérképen a III. kamránál. */
  markMap(): void {
    const { chart } = this;
    if (!chart || chart.marked) return;
    chart.marked = true;
    markChamber(chart.canvas);
    chart.map.needsUpdate = true;
  }

  /** Megremeg az üveg: ennyivel mozdul el, méter. */
  rattle(by: number): void { this.object.getObjectByName('mine:glass')!.position.z = by; }

  /** Megrándul a kompresszorház ajtaja és rajta a retesz, −1..1. */
  shudder(by: number): void {
    const { leaf, rod } = CHAPTER4.visit.jolt;
    this.shelter.shudder(by * leaf);
    if (this.rod) this.rod.position.y = by * rod;
  }

  update(dt: number, steady: boolean): void {
    openDoorway(this.shelter.angle);
    if (this.rod) this.rod.position.x = MathUtils.damp(this.rod.position.x, this.shelter.bolted ? M.bolt.slide : 0, M.bolt.follow, dt);
    this.machines.update(dt);
    this.time += dt;
    this.cone.uniforms['time']!.value += dt;
    // Másodpercenként ugrik, mint a régi villanyórák.
    if (this.inPast) this.past.second.rotation.z = -Math.floor(this.time) * (Math.PI / 30);
    const { stove: S } = M, f = (steady ? 1 : flicker(this.time)) * this.flare;
    this.inside.color.value[1]!.set(S.color).multiplyScalar(S.intensity * f);
    this.ember.color.set(S.color).multiplyScalar(S.glow * (0.75 + 0.25 * f));
    if (this.stoveHalo) this.stoveHalo.material.opacity = 0.3 * f;
  }

  /** SPEC-4 8.3: a felvételi folyosó 1986-ban. Csak a látvány változik, az ütközés nem. */
  setPast(on: boolean): void {
    const { color, intensity, wear } = M.corridor.past;
    this.inPast = this.past.group.visible = on;
    this.today.visible = !on;
    WEAR.value = on ? wear : 1;
    for (const c of this.old.color.value) c.set(color).multiplyScalar(on ? intensity : 0);
  }
  get isPast(): boolean { return this.inPast; }

  /** Minden látszik: a fejezet elején, a fekete kép alatt így készülnek el az árnyalók. */
  showAll(): void { this.road.visible = this.past.group.visible = this.today.visible = true; for (const { group } of Object.values(this.rooms)) group.visible = true; }
}

/** Az út két oldalának láthatatlan fala és a kezdőpont mögötti zár a dobozokhoz fűzve. */
function withSides(boxes: BufferGeometry): BufferGeometry {
  const position = Array.from(boxes.getAttribute('position').array as Float32Array), index = Array.from(boxes.index!.array), top = L + 3;
  const wall = (a: { x: number; z: number }, b: { x: number; z: number }) => { const k = position.length / 3; position.push(a.x, L - 0.1, a.z, b.x, L - 0.1, b.z, b.x, top, b.z, a.x, top, a.z); index.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const sides = roadSides();
  for (const line of sides) line.forEach((p, i) => { if (i) wall(line[i - 1]!, p); });
  wall(sides[0]![0]!, sides[1]![0]!);
  const g = boxes.clone();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g.setIndex(index);
  return g;
}

import * as THREE from 'three';
import { AudioEngine } from '../audio/AudioEngine';
import { SoundDirector } from '../audio/SoundDirector';
import { ATTIC, CAMERA, CELLAR, CHAPTER2, CHAPTER3, CHAPTER4, CHAPTER5, FAMILY_PHOTO_ALIGN, HOUSE, KNOCK_JOLT, LADDER, LIGHTMAP, MEASURE, MENU, PHONE_LIGHT, PHYSICS, PLAYER, PROLOGUE, REFLECTION, SETTINGS, WINDOW_CALL, ZOOM } from '../config';
import { Inspector, type Inspectable, isSheet } from '../interact/Inspector';
import { type Extras, Interactor, type Target } from '../interact/Interactor';
import { type AlignSetup, FAMILY_SETUP, MINERS_SETUP, PhotoAlign, type View } from '../interact/PhotoAlign';
import { type Found, PrintMeasure } from '../interact/PrintMeasure';
import { Ruler } from '../interact/Ruler';
import { createInspectMaterials, paintGirl } from '../interact/photoTextures';
import { verticalFov, zoomedFov } from '../player/fov';
import { PlayerBody } from '../player/PlayerBody';
import { headBobOffset } from '../player/HeadBob';
import { type MoveInput, PlayerController } from '../player/PlayerController';
import { FamilyPhoto } from '../render/FamilyPhoto';
import { MinersOverlay } from '../render/MinersOverlay';
import { aimedTag } from '../world/mine/pieces';
import { BASE_LAYER, LightmapMixer } from '../render/LightmapMixer';
import { setBurning } from '../render/blaze';
import { createPipeline, type Pipeline } from '../render/pipeline';
import { SEPIA_GLSL } from '../render/sepia';
import { captureLevels, captureProbes } from '../render/probes';
import { drawWallArt } from '../render/wallArt';
import { loadQuality, QUALITY, type QualityLevel, QualityProbe, saveQuality } from '../render/quality';
import { drawMinersPhoto } from '../render/MinersPhoto';
import { disposeModel } from '../world/faces';
import { WindowReflection } from '../render/WindowReflection';
import { knockJolt } from '../sequences/KnockJolt';
import { createReflectionPose, reflectionPose, type ReflectionPose } from '../sequences/ReflectionSequence';
import { AtticStage } from '../sequences/AtticStage';
import { CellarStage } from '../sequences/CellarStage';
import { Visit } from '../sequences/Visit';
import { Chapter2Stage } from '../sequences/Chapter2Stage';
import { HuntStage } from '../sequences/HuntStage';
import { FireStage } from '../sequences/FireStage';
import { MineStage } from '../sequences/MineStage';
import { PrologueStage } from '../sequences/PrologueStage';
import type { SequenceEffect } from '../sequences/Sequencer';
import { clueLog } from '../story/ClueLog';
import { TEXTS } from '../story/chapter1/texts.hu';
import { clueLog2 } from '../story/chapter2/clues';
import { initialChapter2 } from '../story/chapter2/machine';
import { TEXTS2 } from '../story/chapter2/texts.hu';
import { BEAT2_IDS, MEASURED, type Beat2Id, isChapter2, type Story2State } from '../story/chapter2/types';
import { clueLog3 } from '../story/chapter3/clues';
import { initialChapter3 } from '../story/chapter3/machine';
import { clueLog4, REQUIRED_LAMPS } from '../story/chapter4/clues';
import { initialChapter4, pumping } from '../story/chapter4/machine';
import { TEXTS4 } from '../story/chapter4/texts.hu';
import { BEAT4_IDS, type Beat4Id, isChapter4, type Story4State } from '../story/chapter4/types';
import { BEAT3_IDS, type Beat3Id, isAfterVisit, isChapter3, isHunted, type Story3State } from '../story/chapter3/types';
import { TEXTS3 } from '../story/chapter3/texts.hu';
import { clueLog5 } from '../story/chapter5/clues';
import { initialChapter5 } from '../story/chapter5/machine';
import { TEXTS5 } from '../story/chapter5/texts.hu';
import { BEAT5_IDS, type Beat5Id, isChapter5, isGoingDown, type Story5State } from '../story/chapter5/types';
import { initialStory } from '../story/StoryMachine';
import type { BeatId, StoryState } from '../story/types';
import { Blackout } from '../ui/Blackout';
import { Hud } from '../ui/Hud';
import type { KeyContext, KeyMode } from '../ui/keyHints';
import { Notebook } from '../ui/Notebook';
import { Menu, type StartMode } from '../ui/Menu';
import { Subtitles } from '../ui/Subtitles';
import { Dust } from '../world/Dust';
import { Lighting } from '../world/Lighting';
import { isThing2, type ThingId } from '../world/propLayout';
import { OUTSIDE, roomAt } from '../world/rooms';
import { isBelowThing } from '../world/cellarLayout';
import { FLOOR_Y, tunnelAt, tunnelFloor } from '../world/cellarPlan';
import { World } from '../world/World';
import { isInsideHouse } from '../world/layout';
import { Village } from '../world/Village';
import { ZoneTracker } from '../world/zones';
import { loadAssets } from './Assets';
import { Input } from './Input';
import { loadSave, markReached, reachedChapter, type Save, writeSave } from './Save';
import { loadSettings, saveSettings } from './Settings';
import { type AnyStory, StoryRunner } from './StoryRunner';

const MAX_PITCH = Math.PI / 2 - 0.02;
/** Dél felé néz, az ablakra. */
const WINDOW_POSE = { yaw: Math.PI + THREE.MathUtils.degToRad(REFLECTION.turnDeg), pitch: 0 };

/** Ekkor kezd töltődni a 2. fejezet szereplője: a cím alatt van rá idő. */
const LOAD_MARCI_AT: SequenceEffect = 'cutToBlack';
const isSecond = (beat: string): beat is Beat2Id => beat !== 'end' && (BEAT2_IDS as readonly string[]).includes(beat);
/** A `gabor` és az `end` név a korábbi fejezeteké. */
const isFourth = (beat: string): beat is Beat4Id => beat !== 'end' && (BEAT4_IDS as readonly string[]).includes(beat);
/** Az `attic`, a `cellar` és az `end` név a 3. fejezeté is: ott a mostani fejezet dönt. */
const isFifth = (beat: string): beat is Beat5Id => beat !== 'end' && (BEAT5_IDS as readonly string[]).includes(beat);
const isThird = (beat: string): beat is Beat3Id => (BEAT3_IDS as readonly string[]).includes(beat);
/** Hibakereséshez: a pincés lépések kezdőhelye. */
function placeBelow(beat: string): { x: number; y: number; z: number; yawDeg: number } | undefined {
  const { cellar, tunnel, glasses } = CHAPTER3.below;
  if (beat === 'cellar') return { ...cellar, y: FLOOR_Y };
  if (beat !== 'tunnel' && beat !== 'glasses') return undefined;
  const s = beat === 'tunnel' ? tunnel : glasses, { x, z, yaw } = tunnelAt(s);
  return { x, z, y: tunnelFloor(s), yawDeg: 180 + THREE.MathUtils.radToDeg(yaw) };
}
/** Egy fejezet vége után a következő jön; a legutolsó kész fejezet végét nincs mit folytatni. */
const unfinished = (save: Save | null): Save | null => (save?.chapter === 5 && save.story.beat === 'end' ? null : save);
/** Ameddig a mentés szerint eljutott: a befejezett fejezet a következőt is megnyitja. */
const reachedBy = (save: Save | null): number => (save ? Math.min(5, save.chapter + (save.story.beat === 'end' ? 1 : 0)) : 1);

export class Game {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, CAMERA.near, CAMERA.far);
  readonly pipeline: Pipeline;
  readonly input: Input;
  readonly world = new World();
  readonly player = new PlayerController(this.world.colliders);
  readonly audio = new AudioEngine(this.camera, this.world);
  readonly story = new StoryRunner({
    say: (id) => { if (id.startsWith('clue.')) this.subtitles.sayClue(id); else this.subtitles.say(id); },
    save: (state) => this.save(state),
    effect: (id) => this.effect(id),
    setRadio: (on) => this.director.setRadio(on),
    hintSound: (clue) => this.director.hintSound(clue),
  });
  readonly inspector = new Inspector(createInspectMaterials());
  readonly notebook = new Notebook();
  readonly align = new PhotoAlign();
  readonly measure = new PrintMeasure();
  private readonly ruler = new Ruler();
  readonly familyPhoto = new FamilyPhoto();
  readonly minersOverlay = new MinersOverlay(() => (this.inspector.photoFront as THREE.MeshStandardMaterial).map);
  readonly reflection = new WindowReflection();
  paused = true;
  /** Minden betöltött, indítható a játék. */
  loaded = false;
  /** Hibakereséshez: falu, tükröződés és bányászfotó nélkül gyorsabban indul. A látványt nem nézi, aki kéri. */
  plain = false;
  /** Próbajelenet: a történet áll, és nincs mentés, hogy a játékos állása megmaradjon. */
  trial: { begin(): void; update(dt: number): void; spoke(text: string, who: string): void } | undefined;
  quality: QualityLevel = loadQuality() ?? 'medium';
  /** Csak az első indításkor mér. */
  probe: QualityProbe | undefined = loadQuality() ? undefined : new QualityProbe((q) => { this.setQuality(q); saveQuality(q); });
  readonly settings = loadSettings();
  frames = 0;
  yaw = THREE.MathUtils.degToRad(PLAYER.start.yawDeg);
  pitch = 0;
  private started = false;
  private leaving = false;
  private lampLevel = 1;
  /** Fut-e a záró jelenet képe, és mennyire látszik előtte az alak az ablakban. */
  private wasClosing = false;
  /** A 2. fejezet eleje: a kép feketéből nyílik. `ready` előtt a szereplő még töltődik; `photo`: Dani most teszi el a fényképet. */
  /** Hányszoros most a nagyítás. */
  private zoom = 1;
  private opening: { time: number; ready: boolean; photo: boolean } | undefined;
  private figure = 0;
  private readonly mixers: LightmapMixer[] = [];
  private readonly saved = unfinished(loadSave());
  private readonly timer = new THREE.Timer();
  private readonly director = new SoundDirector(this.world, this.player, this.audio);
  private readonly lighting = new Lighting(this.scene);
  private readonly village = new Village(this.world.surfaces);
  private readonly dust = new Dust();
  readonly body = new PlayerBody();
  readonly prologue = new PrologueStage(this.world, this.camera, {
    say: (id) => this.subtitles.say(id),
    effect: (id) => {
      this.director.prologue(id);
      if (id !== 'arrive') return;
      // Előbb áll át a játékos az utcára, mert a lépésváltás ment.
      this.leavePrologue();
      this.story.finishIntro();
    },
  });
  readonly subtitles = new Subtitles((text, who, aloud) => {
    if (who && this.trial) this.trial.spoke(text, who); else if (!this.fire.spoke(text, who) && !this.stage.spoke(text, who) && !this.mine.spoke(text, who)) this.audio.speak(text, undefined, undefined, aloud);
  });
  readonly stage = new Chapter2Stage({
    world: this.world, audio: this.audio, subtitles: this.subtitles, eye: this.camera.position,
    story: () => this.story.state, sequence: () => this.story.sequence, steady: () => this.settings.reduceFlicker,
    send: (event) => this.story.send(event), finish: (id) => this.story.finish(id), lampOn: (room) => this.switchLamp(room), busy: (on) => this.setBlocking(on),
    view: this, known: (clue) => (this.story.state.clues as readonly string[]).includes(clue), wind: (level, seconds) => this.director.setWind(level, seconds),
  });
  /** Az éjszakai látogató (3. fejezet). */
  readonly hunt = new HuntStage({
    world: this.world, audio: this.audio, player: this.player, eye: this.camera.position, view: this,
    steady: () => this.settings.reduceFlicker, switchLamp: (room) => this.switchLamp(room), say: (id) => this.subtitles.say(id),
    climbing: () => this.loft.climbs, leavesOpen: () => this.loft.active, unlocked: () => this.visit.evicted(), gone: () => this.visit.gone(),
  });
  /** A látogatás menete a történetben (3. fejezet). */
  readonly visit = new Visit({
    world: this.world, player: this.player, eye: this.camera.position, hunt: this.hunt, story: () => this.story.state,
    send: (event) => this.story.send(event), say: (id) => this.subtitles.say(id), wind: (level, seconds) => this.director.setWind(level, seconds),
    lampOff: (room) => { if (this.world.isLit(room)) this.world.toggleLamp(room); },
  });
  /** A létra, a padlás, a doboz és a napló (3. fejezet). */
  readonly loft = new AtticStage({
    world: this.world, audio: this.audio, player: this.player, phone: this.hunt.phone, view: this,
    story: () => this.story.state, send: (event) => this.story.send(event), busy: (on) => this.setBlocking(on), talking: () => this.subtitles.busy, steady: () => this.settings.reduceFlicker,
    ladderTaken: () => this.hunt.intruder?.onLadder ?? false, inspect: (id) => this.openInspector(id), release: () => { if (this.inspector.active) this.closeInspector(); }, say: (id) => this.subtitles.say(id),
    moved: (up) => { this.world.inAttic = up; this.village.object.visible = !up && !this.plain; },
  });
  /** A pince, a táró és a zárójelenet (3. fejezet). */
  readonly deep = new CellarStage({
    world: this.world, audio: this.audio, player: this.player, phone: this.hunt.phone, eye: this.camera.position, view: this,
    story: () => this.story.state, send: (event) => this.story.send(event), say: (id) => this.subtitles.say(id), talking: () => this.subtitles.busy, busy: (on) => this.setBlocking(on),
  });
  private readonly move: MoveInput = { forward: 0, right: 0, fast: false, crouch: false };
  /** A bányaüzem (4. fejezet). */
  readonly mine: MineStage = new MineStage({
    world: this.world, audio: this.audio, player: this.player, phone: this.hunt.phone,
    story: () => this.story.state, send: (event) => this.story.send(event), talking: () => this.subtitles.busy, busy: (on) => this.setBlocking(on), yaw: () => this.yaw, pitch: () => this.pitch,
    photoBack: () => (this.inspector.photoBack as THREE.MeshStandardMaterial).map?.image as HTMLCanvasElement | undefined,
    axis: () => this.input.axis('KeyA', 'KeyD'), say: (id) => this.subtitles.say(id), line: (line) => this.subtitles.sayLine(line), skip: () => this.subtitles.skip(), steady: () => this.settings.reduceFlicker,
    subtitles: this.subtitles, move: this.move, eye: this.camera.position, put: (at) => this.placeAt(at),
    yardLamp: (on) => this.world.mine.setLamp(this.pipeline.renderer, on),
  });
  /** Az égő ház (5. fejezet). */
  readonly fire = new FireStage({
    world: this.world, audio: this.audio, player: this.player, phone: this.hunt.phone, view: this,
    story: () => this.story.state, send: (event) => this.story.send(event), talking: () => this.subtitles.busy, steady: () => this.settings.reduceFlicker,
    paused: () => this.inspector.active !== undefined || this.loft.climbs || this.opening !== undefined, put: (at) => this.placeAt(at, this.pitch),
    eye: this.camera.position, subtitles: this.subtitles, busy: (on) => this.setBlocking(on),
  });
  /** A múltban nem ég a telefon; utána olyan lesz, amilyen volt. */
  private phoneBefore: boolean | undefined;
  private readonly extras: Extras = { things: new Set(), person: undefined, prints: undefined };
  private readonly blackout = new Blackout();
  private readonly menu = new Menu({
    hasSave: this.saved !== null, reached: Math.max(reachedBy(this.saved), reachedChapter()), settings: this.settings, quality: () => this.quality,
    setQuality: (q) => { this.probe = undefined; this.setQuality(q); saveQuality(q); },
    changed: () => { saveSettings(this.settings); this.applySettings(); },
  });
  private readonly hud = new Hud();
  private readonly keys: KeyContext = { mode: 'wait', act: '', photo: false, phone: undefined, phoneDue: false, crouchDue: false, zoom: false, count: 0 };
  /** Amit a célkereszt mellett álló művelet tenne. */
  private actWord = '';
  private readonly interactor = new Interactor(this.world);
  private readonly zones = new ZoneTracker((zone, inside) => {
    if (zone !== 'behindHouse') this.story.send({ type: inside ? 'zone:enter' : 'zone:leave', zone });
    else if (inside) this.story.send({ type: 'clue:found', id: 'yardSnow' });
  });
  private readonly view: View = { x: 0, z: 0, yaw: 0, pitch: 0 };
  private readonly endPose = createReflectionPose();
  private target: Target | undefined;
  /** A játékos függőleges látószöge, az ablak alakjából. */
  private fov = 60;

  constructor(canvas: HTMLCanvasElement) {
    this.scene.add(this.world.object, this.world.mine.object, this.village.object, this.prologue.object, this.dust.object, this.audio.object, this.camera, this.body.object, this.reflection.glass, this.ruler.object);
    this.player.teleport(PLAYER.start.x, PLAYER.start.z);
    this.camera.rotation.order = 'YXZ';
    this.pipeline = createPipeline(canvas, this.scene, this.inspector.scene, this.camera, this.quality);
    this.setQuality(this.quality);
    this.inspector.scene.add(this.familyPhoto.overlay, this.minersOverlay.mesh);
    const wall = this.world.props.pictureFace;
    wall.map = this.familyPhoto.texture;
    // A jelenet meleg fénye a képen és a szobában is benne van: a régi tónus nélkül vörös volna.
    wall.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${SEPIA_GLSL}\nvoid main() {`)
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = sepia(diffuseColor.rgb, vMapUv, 1.0);');
    };
    wall.color.setRGB(...FAMILY_PHOTO_ALIGN.wallTint);
    this.applySettings();
    addEventListener('resize', () => this.resize());

    this.input = new Input(canvas);
    this.input.onLook = (dx, dy) => this.look(dx, dy);
    this.input.onWheel = (delta) => { if (this.notebook.isOpen) this.notebook.scroll(delta);
      else if (this.inspector.active) this.inspector.zoom(delta);
      else if (this.loft.frozen) this.loft.scroll(delta);
      else if (this.mine.frozen) this.mine.scroll(delta);
      else if (this.fire.frozen) this.fire.call.conversation.wheel(delta);
      else this.stage.conversation.wheel(delta);
    };
    this.input.onPress = (code) => this.press(code);
    // Ha az egérzár bármi okból megszűnik, a játék mindig megáll.
    this.input.onLockChange = (locked) => {
      this.paused = !locked;
      this.menu.setVisible(!locked);
      if (!locked) this.hud.setKeys(undefined);
      this.hud.setVisible(locked && !this.notebook.isOpen && !this.handsFull && !this.scripted && !this.prologue.reading && !this.stage.frozen && !this.loft.frozen && !this.deep.frozen && !this.mine.frozen && !this.fire.frozen && !this.opening);
      this.audio.setRunning(locked && !this.notebook.isOpen);
    };
    this.menu.onQuit = () => { this.save(this.story.state); location.reload(); };
    this.menu.onStart = async (mode) => {
      void this.audio.start(); // a hang csak felhasználói kattintásból indulhat
      if (!this.started) this.begin(mode);
      if (!(await this.input.requestLock())) this.menu.showRetry();
    };
    this.timer.connect(document);
    void this.load();
  }

  private async load(): Promise<void> {
    const { renderer } = this.pipeline;
    const { house, ground, attic, cellar, faces, body } = await loadAssets(this.world, (done) => this.menu.setProgress(done * 0.95));
    const loftLight = attic.get(BASE_LAYER);
    if (loftLight) this.world.attic.setLightmap(loftLight);
    const deepLight = cellar.get(BASE_LAYER);
    if (deepLight) this.world.cellar.setLightmap(deepLight);
    if (house.has(BASE_LAYER)) {
      this.lighting.useBaked();
      const walls = new LightmapMixer(house, LIGHTMAP.fill);
      this.mixers.push(walls);
      this.world.setHouseLightmap(walls.texture);
      if (ground.has(BASE_LAYER)) {
        const snow = new LightmapMixer(ground);
        this.mixers.push(snow);
        this.world.setGroundLightmap(snow.texture);
      }
      renderer.shadowMap.needsUpdate = true;
      if (this.plain) this.world.decor.object.visible = false;
      else {
        const art = drawWallArt(renderer, faces.antal);
        this.world.decor.setArt(art);
        this.world.papers.draw();
        this.world.attic.drawLabels();
        this.world.cellar.drawLabels();
        paintGirl(this.inspector.girlFront, art);
      }
      // A falu és a hó a szobák tükröződésében nem látszik, a hatvan felvételen viszont sokat lassítana.
      const outdoors = [this.village.object, this.world.snowfall.object];
      for (const o of outdoors) o.visible = false;
      if (!this.plain) captureProbes(renderer, this.scene, this.world, (lit) => {
        this.world.lamps.show(lit);
        for (const m of this.mixers) m.mix(renderer, lit);
      });
      for (const o of outdoors) o.visible = !this.plain;
      this.world.lamps.show(this.world.shownLamps());
    }
    if (faces.dani && faces.antal && !this.plain) this.developPhoto(faces.dani, faces.antal);
    if (faces.dani) this.reflection.attach(faces.dani);
    this.applyLamps();
    if (body) this.body.attach(body);
    this.body.update(0, this.player, this.camera.position, 0, 0, this.world.probes, this.world.shownLamps());
    await this.pipeline.warm();
    if (!this.plain) this.reflection.warm(renderer, this.camera);
    this.capturePhoto();
    // Aki a házból folytatja, annak a prológus nem kell.
    if (!this.plain && (!this.saved || this.saved.story.beat === 'intro')) this.prologue.warm(() => this.pipeline.composer.render(0));
    this.loaded = true;
    this.menu.setProgress(1);
  }

  /** A koppanás ereje ebben a képkockában, 0..1. */
  private get jolt(): number { return this.story.sequence === 'knock' ? knockJolt(this.story.sequenceTime) : 0; }

  /** Az ütésekre elhalványulnak a lámpák. Villódzáscsökkentéssel nem. */
  private dimLamps(): void {
    const level = this.settings.reduceFlicker ? 1 : 1 - KNOCK_JOLT.dim * this.jolt;
    if (level === this.lampLevel) return;
    this.lampLevel = level;
    this.world.lamps.setLevel(level);
    const lit = this.world.shownLamps();
    for (const m of this.mixers) m.mix(this.pipeline.renderer, lit, level);
  }

  /** A kapcsolók állása szerint összerakja a beégetett fényt és a tükröződéseket. */
  private applyLamps(): void {
    this.world.lampsDirty = false;
    const lit = this.world.shownLamps();
    for (const m of this.mixers) m.mix(this.pipeline.renderer, lit, this.lampLevel);
    this.world.applyProbes();
  }

  /** A bányászfotó a két arcmodellből; Antalé utána már nem kell. */
  private developPhoto(dani: THREE.Object3D, antal: THREE.Object3D): void {
    const { map } = this.inspector.photoFront as THREE.MeshStandardMaterial;
    if (!map) return;
    drawMinersPhoto(map.image as HTMLCanvasElement, this.pipeline.renderer, dani, antal);
    // A vázlatnál nagyobb kép új textúrát kér.
    map.dispose();
    map.needsUpdate = true;
    disposeModel(antal);
  }

  /** A családi kép a kész jelenetből készül. */
  private capturePhoto(): void {
    const { shadowMap } = this.pipeline.renderer;
    shadowMap.needsUpdate = true;
    this.familyPhoto.capture(this.pipeline.renderer, this.scene, this.world);
    this.world.shadowsDirty = true;
  }

  private applySettings(): void {
    const s = this.settings;
    this.pipeline.setBrightness(s.brightness);
    for (const id of ['ambient', 'voice', 'sfx'] as const) this.audio.setVolume(id, s[id]);
    this.world.fire.steady = s.reduceFlicker;
    document.documentElement.style.setProperty('--subtitle-scale', String(SETTINGS.subtitleScale[s.subtitles]));
    this.resize();
  }

  setQuality(level: QualityLevel): void {
    this.quality = level;
    this.pipeline.setQuality(level);
    const { intruder, phone } = this.hunt;
    for (const { shadow } of [this.world.fire.light, this.world.lamps.light, phone.light, ...(intruder ? [intruder.beam] : [])]) {
      shadow.mapSize.setScalar(QUALITY[level].shadowMapSize);
      shadow.map?.dispose();
      shadow.map = null;
    }
    this.world.shadowsDirty = true;
  }

  start(): void {
    this.pipeline.renderer.setAnimationLoop((time) => {
      this.timer.update(time);
      // Betöltés közben csak a menü látszik, a kirajzolás a betöltést lassítaná.
      if (!this.loaded) return;
      const delta = this.timer.getDelta();
      if (!this.paused) {
        this.update(delta);
        this.probe?.update(delta);
      }
      this.placeCamera();
      this.moveBody(this.paused ? 0 : delta);
      this.lighting.setPlace(this.camera.position);
      if (!this.opening || this.opening.ready) this.world.viewLevels(this.camera);
      const viewHeight = innerHeight * this.pipeline.renderer.getPixelRatio();
      this.world.animate(delta, this.camera, this.hunt.phone.light, viewHeight, this.reflecting, this.closing?.flare);
      this.fire.animate(delta, this.camera, viewHeight);
      this.prologue.animate(delta);
      if (!this.world.away) this.village.update(delta, this.world.inAttic || this.world.underground || isInsideHouse(this.camera.position.x, this.camera.position.z, 0));
      this.lighting.update(delta);
      this.dimLamps();
      if (this.world.lampsDirty) this.applyLamps();
      if (this.world.shadowsDirty) {
        this.world.shadowsDirty = false;
        this.world.movedShadow = undefined;
        this.pipeline.renderer.shadowMap.needsUpdate = true;
      }
      this.pickShadows();
      // A fekete kép alatt fordulnak az új árnyalók: a kirajzolás addig csak megakasztaná.
      if (!this.opening || this.opening.ready) {
        if (!this.world.away) this.reflection.render(this.pipeline.renderer, this.camera);
        this.pipeline.composer.render(delta);
      }
      this.frames++;
    });
  }

  /** Elavult árnyékok, amelyek még nem készültek el. */
  private readonly stale = { fire: false, lamp: false, phone: false };

  /** Csak azok az árnyékok készülnek újra, amelyeknél mozdult valami: mindegyik a jelenet egy-egy kirajzolása. */
  private pickShadows(): void {
    const { world, hunt } = this, { fire, lamps, movedShadow } = world, { shadowMap } = this.pipeline.renderer, all = shadowMap.needsUpdate, { intruder, phone } = hunt;
    world.movedShadow = undefined;
    const { stale } = this, { shadow: fireShadow } = fire.light, { shadow: lampShadow } = lamps.light;
    if (all || movedShadow === 'fire') stale.fire = true;
    if (all || movedShadow === 'lamp') stale.lamp = true;
    // Amíg az alak a házban jár, egy képkockában csak az egyik készül el, a többi a következőkre marad.
    const beam = intruder?.beam.shadow, beamNow = beam !== undefined && (intruder!.beamMoved || !beam.map), onlyOne = intruder?.present ?? false;
    // A padlásról nézve a ház hiányos: a benti fények árnyéka a visszatérésig a régi marad. Új minőségnél viszont egy teljes kép kell.
    if (!world.away && !world.wholeHouse && !(fireShadow.map && lampShadow.map)) { world.showLevels(true, true); stale.fire = stale.lamp = true; }
    const whole = world.wholeHouse, fireNow = whole && stale.fire && !(onlyOne && beamNow && fireShadow.map), lampNow = whole && stale.lamp && !(onlyOne && (beamNow || fireNow) && lampShadow.map);
    if (fireNow) stale.fire = false;
    if (lampNow) stale.lamp = false;
    fireShadow.autoUpdate = fireNow;
    lampShadow.autoUpdate = lampNow;
    if (beam) { beam.autoUpdate = beamNow; intruder!.beamMoved = false; }
    // A telefoné is kihagy egy képkockát, ha az alak lámpájáé készül, de kettőt egymás után soha.
    const { shadow: phoneShadow } = phone.light, wait = beamNow && phone.lit && phoneShadow.map !== null && !stale.phone;
    stale.phone = wait;
    phoneShadow.autoUpdate = !wait && (phone.lit || (intruder !== undefined && !phoneShadow.map));
    shadowMap.needsUpdate = fireNow || lampNow || beamNow || phoneShadow.autoUpdate;
  }

  /** Egy képkockányi játékidő. Nyitott napló mellett áll az idő. */
  update(delta: number): void {
    // A napló alatt áll az idő, de a súgó ilyenkor is a használható gombokat mutatja.
    if (this.notebook.isOpen) { this.syncKeys(); return; }
    const dt = Math.min(delta, PHYSICS.maxFrameDelta);
    this.syncCoat();
    if (this.opening && !this.open(dt)) return;
    this.updatePrologue(dt);
    this.readMove();
    this.world.update(dt, this.player, this.move, this.yaw);
    this.stage.holdInside(this.player.position);
    if (!this.world.away && !this.world.inAttic && !this.world.underground) this.zones.update(this.player.position.x, this.player.position.z);
    this.director.update();
    this.audio.update(dt, this.player.position);
    this.dust.update(dt);
    if (this.trial) this.trial.update(dt); else this.story.update(dt, this.subtitles.busy);
    this.visit.update(dt);
    this.hunt.update(dt);
    this.loft.update(dt);
    this.deep.update(dt);
    this.mine.update(dt);
    this.fire.update(dt);
    this.stage.update(dt);
    this.subtitles.update(dt);
    const read = this.inspector.update(dt);
    if (read) this.story.send({ type: 'clue:found', id: read });

    this.updateAlign(dt);
    this.updateMeasure(dt);

    this.updateZoom(dt);
    this.placeCamera();
    this.fadeFigure(dt);
    this.updateScreen();
    this.placeCamera();
    this.aim();
    if (this.stage.garden.black) void this.hunt.load();
    const { state } = this.story;
    if (isChapter3(state) && this.loft.ending?.over) { this.openChapter4(state); return; }
    if (isChapter4(state) && this.mine.ending?.over) { this.openChapter5(state); return; }
    // Az utolsó kész fejezet végén a főmenü jön: az oldal újratöltése mindent alaphelyzetbe tesz.
    if (this.fire.ending?.over && !this.leaving) { this.leaving = true; location.reload(); }
    if (!this.ended) return;
    // Egy fejezet címe után a következő kezdődik.
    if (isChapter2(state)) this.openChapter3(state); else if (!isChapter3(state) && !isChapter4(state) && !isChapter5(state)) this.openChapter2(state);
  }

  /** Hibakereséshez: a megadott lépés elejére ugrik, a nyomok megtartásával. */
  skipTo(beat: BeatId | Beat2Id | Beat3Id | Beat4Id | Beat5Id): void {
    this.subtitles.clear();
    this.audio.reset();
    this.zones.reset();
    if (this.align.active) { this.align.cancel(); this.endAlign(); }
    if (this.measure.active) { this.measure.cancel(); this.endMeasure(); }
    const { state } = this.story;
    if (isFifth(beat) && (isChapter5(state) || !isThird(beat))) {
      const places: Readonly<Partial<Record<Beat5Id, { x: number; z: number; yawDeg: number; y?: number }>>> = { ...CHAPTER5.places, attic: { ...LADDER.top, y: ATTIC.rise } };
      if (this.prologue.onSite) { this.prologue.stop(); this.leavePrologue(); }
      this.leaveMine();
      this.placeAt(places[beat] ?? CHAPTER5.start);
      const from = isChapter5(state) ? state : initialChapter5(isChapter4(state) ? state : undefined), called = beat !== 'arrive' && beat !== 'hall' && !from.anna, saved = isGoingDown(beat) && !from.rescued;
      this.startChapter5({ ...from, ...(called ? { anna: 'truth' as const } : {}), ...(saved ? { rescued: 'diary' as const } : {}), clues: [...from.clues, ...(called ? ['annaCall' as const] : []), ...(saved ? ['rescued' as const] : [])], beat, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0 });
      return;
    }
    if (isChapter5(state)) this.leaveFire();
    // Gábornak a 2. fejezetben is van ilyen nevű lépése: ott az az érvényes.
    if (isFourth(beat) && (beat !== 'gabor' || isChapter4(state))) {
      const from = isChapter4(state) ? state : initialChapter4(isChapter3(state) ? state : undefined), places: Readonly<Partial<Record<Beat4Id, { x: number; z: number; yawDeg: number; y?: number }>>> = CHAPTER4.places, late = pumping(beat), read = beat === 'gabor' || beat === 'chase' || beat === 'signal';
      if (this.prologue.onSite) { this.prologue.stop(); this.leavePrologue(); }
      this.placeAt(places[beat] ?? CHAPTER4.start);
      this.startChapter4({ ...from, beat, beatSeconds: 0, armedSeconds: 0, ...(beat === 'dispatch' || late ? { clues: [...new Set([...from.clues, ...REQUIRED_LAMPS, ...(late ? ['tape', 'mineMap'] as const : []), ...(read ? ['gateKey', 'floodPlan', 'ottoNote'] as const : [])])] } : {}),
        // A szivattyúk előtt már sötét az udvar, és Dani válaszolt magának.
        ...(late ? { switches: { ...from.switches, yard: false, machines: true }, flags: { ...from.flags, 'theory.open': true, ...(read ? { cassette: true } : {}), ...(read && beat !== 'gabor' ? { crashed: true, free: true } : {}) } } : {}) });
      return;
    }
    this.leaveMine();
    if (isThird(beat)) {
      const from = isChapter3(state) ? state : initialChapter3(isChapter2(state) ? state : undefined), up = beat !== 'papers', after = isAfterVisit({ beat }), deep = placeBelow(beat), read = ['papers', 'attic', 'diary'].includes(beat) ? [] : ['diary', 'confession'] as const;
      if (this.prologue.onSite) { this.prologue.stop(); this.leavePrologue(); }
      if (deep) this.placeAt(deep);
      else if (!isChapter3(state) || up !== this.world.inAttic) this.placeAt(up ? { ...LADDER.top, y: ATTIC.rise } : CHAPTER3.start);
      // Az álarcos után csak a kamrában ég a lámpa.
      if (after) this.world.restoreLamps(['pantry']);
      this.startChapter3({ ...from, beat, beatSeconds: 0, armedSeconds: 0, flags: { ...from.flags, ladder: up || from.flags['ladder'] === true, phone: up, visited: after }, clues: [...new Set([...from.clues, ...read, ...(beat === 'glasses' ? ['pipe', 'twoPrints', 'sign', 'glasses'] as const : [])])] });
      return;
    }
    if (isChapter3(state)) { this.hunt.reset(); this.loft.leave(); this.deep.leave(); }
    if (isSecond(beat)) {
      const from = isChapter2(state) ? state : initialChapter2(), later = !['call', 'alone', 'doorbell', 'marci'].includes(beat), over = beat === 'aloneAgain' || beat === 'lamp';
      this.startChapter2({ ...from, beat, beatSeconds: 0, flags: { ...from.flags, arrived: later, coat: later || from.flags['coat'] === true, gaborIn: over },
        clues: [...new Set([...from.clues, ...(later && beat !== 'search' ? ['woodshed', 'well'] as const : []), ...(over ? ['heard', 'papers'] as const : [])])] });
    } else this.story.start({ ...(isChapter2(state) || isChapter3(state) || isChapter4(state) || isChapter5(state) ? initialStory() : state), beat, beatSeconds: 0, armedSeconds: 0 });
    this.syncPrologue();
  }

  /** A prológus az `intro` lépéshez tartozik: elölről indul, vagy ha a lépés elmúlt, véget ér. */
  private syncPrologue(): void {
    if (this.story.sequence === 'intro') {
      this.prologue.start();
      this.village.object.visible = false;
      this.player.teleport(PROLOGUE.stop.x + PROLOGUE.exit.forward, PROLOGUE.stop.z + PROLOGUE.exit.side);
      this.yaw = THREE.MathUtils.degToRad(PLAYER.start.yawDeg);
      this.pitch = 0;
    } else if (this.prologue.onSite) { this.prologue.stop(); this.leavePrologue(); }
  }

  /** Képváltás a falu utcájára. */
  private leavePrologue(): void {
    this.prologue.leaveSite();
    this.subtitles.clear();
    this.village.object.visible = !this.plain;
    this.player.teleport(PLAYER.start.x, PLAYER.start.z);
    this.yaw = THREE.MathUtils.degToRad(PLAYER.start.yawDeg);
    this.pitch = 0;
    this.director.drive(undefined);
    this.director.sync();
  }

  private updatePrologue(dt: number): void {
    const { prologue, player, input } = this;
    if (!prologue.active) return;
    const { reading } = prologue;
    prologue.update(dt, player.position, this.yaw, input.axis('KeyS', 'KeyW'), this.subtitles.busy, this.settings.reduceFlicker);
    if (prologue.onSite) this.director.drive(prologue.seated ? prologue.car : undefined);
    if (prologue.reading !== reading) this.hud.setVisible(!prologue.reading);
  }

  /** A 2. fejezet eleje: Dani a nappaliban, a fényképpel a kezében. */
  private openChapter2(from?: StoryState): void {
    this.placeAt(CHAPTER2.start);
    this.startChapter2(initialChapter2(from));
  }

  private placeAt({ x, z, yawDeg, y }: { x: number; z: number; yawDeg: number; y?: number }, pitch = 0): void {
    this.player.teleport(x, z, y);
    this.yaw = THREE.MathUtils.degToRad(yawDeg);
    this.pitch = pitch;
  }

  /** A 3. fejezet eleje: Dani épp bezárta a bejárati ajtót. */
  private openChapter3(from?: Story2State): void {
    this.placeAt(CHAPTER3.start);
    this.startChapter3(initialChapter3(from));
  }

  private startChapter3(story: Story3State): void {
    markReached(3);
    this.subtitles.clear();
    this.zones.reset();
    this.audio.setGroup('ambient', 1, CHAPTER2.open.fade);
    this.stage.retire();
    this.hunt.reset();
    this.loft.begin(story);
    this.visit.begin();
    this.deep.begin();
    this.story.start(story);
    this.syncTakeables();
    this.openFrom(this.hunt.load(), false, async () => {
      if (!this.plain) captureLevels(this.pipeline.renderer, this.scene, this.world);
      // A két szint egyszerre is látszhat: együtt készülnek el.
      this.world.showLevels(true, true, true, true, true);
      this.world.attic.air.object.visible = true;
      await this.pipeline.warm();
    });
  }

  /** A 4. fejezet eleje: Dani az erdei úton, a házat maga mögött hagyva. */
  private openChapter4(from?: Story3State): void {
    this.placeAt(CHAPTER4.start);
    this.startChapter4(initialChapter4(from));
  }

  private startChapter4(story: Story4State): void {
    const { hunt, world, pipeline, scene } = this, { mine } = world;
    markReached(4);
    this.subtitles.clear();
    this.zones.reset();
    this.audio.setGroup('ambient', 1, CHAPTER2.open.fade);
    this.stage.retire();
    hunt.reset();
    this.loft.leave();
    this.deep.leave();
    // A ház szereplői lámpáikkal együtt kikerülnek a jelenetből: kevesebb fénnyel kell számolni.
    scene.remove(...this.stage.objects, ...(hunt.intruder?.objects ?? []), this.dust.object);
    this.village.object.visible = this.reflection.glass.visible = false;
    this.mine.begin(story);
    this.story.start(story);
    this.syncTakeables();
    const { light } = hunt.phone;
    this.openFrom(Promise.all([mine.load(pipeline.renderer), this.mine.load()]).then(([, objects]) => [light, light.target, ...objects]), false, async () => {
      if (!this.plain) {
        const probes = new Map(world.probes);
        for (const [room, map] of mine.capture(pipeline.renderer, scene, probes.get(OUTSIDE)?.on)) probes.set(room, { on: map, off: map });
        world.probes = probes;
      }
      mine.showAll();
      await pipeline.warm();
    });
  }

  /** Az 5. fejezet eleje: Dani visszaért a falu utcájára, és a ház ég. */
  private openChapter5(from?: Story4State): void {
    this.leaveMine();
    this.placeAt(CHAPTER5.start);
    this.startChapter5(initialChapter5(from));
  }

  private startChapter5(story: Story5State): void {
    const { hunt, world, pipeline, scene } = this, { light } = hunt.phone;
    markReached(5);
    this.subtitles.clear();
    this.zones.reset();
    this.audio.setGroup('ambient', 1, CHAPTER2.open.fade);
    this.stage.retire();
    hunt.reset();
    this.deep.leave();
    // A ház szereplői itt már nem járnak: kevesebb fénnyel kell számolni.
    scene.remove(...this.stage.objects, ...(hunt.intruder?.objects ?? []).filter((o) => o !== light && o !== light.target), this.dust.object);
    this.reflection.glass.visible = false;
    this.loft.beginBlaze();
    this.fire.begin(story);
    for (const o of [world.object, this.village.object, this.body.object]) setBurning(o, true);
    this.story.start(story);
    this.syncTakeables();
    this.village.dark = true;
    const { gabor } = this.stage, coming = this.fire.needsGabor ? gabor.load().then(() => { this.fire.enterGabor(gabor.who, gabor.plow); return [gabor.who!.object, gabor.plow.object]; }).then((objects) => { for (const o of objects) setBurning(o, true); return objects; }) : Promise.resolve([]);
    this.openFrom(coming.then((objects) => [light, light.target, ...objects]), false, async () => {
      // Minden szint és minden láng egyszerre készül el, a fekete kép alatt.
      world.showLevels(true, true, true, true, true);
      world.attic.air.object.visible = true;
      this.fire.blaze?.showAll();
      await pipeline.warm();
    });
  }

  /** Csak hibakereséskor: eloltja a tüzet, és a többi fejezet háza áll vissza. */
  private leaveFire(): void {
    this.fire.leave();
    this.village.dark = false;
    for (const o of [this.world.object, this.village.object, this.body.object, ...this.stage.objects]) setBurning(o, false);
    this.loft.leave();
    this.scene.add(this.dust.object);
    this.reflection.glass.visible = true;
  }

  /** Vissza a faluba. */
  private leaveMine(): void {
    if (!this.world.away) return;
    this.mine.leave();
    this.scene.add(this.dust.object);
    this.village.object.visible = !this.plain;
    this.reflection.glass.visible = true;
  }

  /** Feketéből indul, és addig nem halad, amíg a szereplő be nem töltődött. */
  private startChapter2(story: Story2State): void {
    markReached(2);
    this.subtitles.clear();
    this.zones.reset();
    this.audio.setGroup('ambient', 1, CHAPTER2.open.fade);
    this.stage.begin(story);
    this.story.start(story);
    this.syncTakeables();
    this.openFrom(this.stage.load().then(() => this.stage.objects), story.beat === 'call' && story.beatSeconds === 0);
  }

  /** Feketéből nyílik a kép, amikor az új szereplők betöltődtek, és az árnyalóik is készen vannak. */
  openFrom(load: Promise<readonly THREE.Object3D[]>, photo = false, warm?: () => Promise<void>): void {
    const opening = { time: 0, ready: false, photo };
    this.opening = opening;
    this.hud.setVisible(false);
    this.pipeline.setAligning(photo);
    void load.then(async (objects) => {
      const fresh = objects.filter((o) => !o.parent);
      if (fresh.length) {
        this.scene.add(...fresh);
        if (this.hunt.ready) this.setQuality(this.quality);
      }
      this.hunt.intruder?.prepare(true);
      if (warm) await warm(); else if (fresh.length) await this.pipeline.warm();
      this.hunt.intruder?.prepare(false);
      opening.ready = true;
    });
  }

  /** A kép felnyílása. Hamis, amíg a játéknak várnia kell. */
  private open(dt: number): boolean {
    const o = this.opening!, { hold, fade, photoDown, photoTime } = CHAPTER2.open;
    if (!o.ready) { this.updateScreen(); return false; }
    o.time += dt;
    if (o.time < Math.max(hold + fade, o.photo ? photoDown + photoTime : 0)) return true;
    this.opening = undefined;
    this.inspector.release();
    this.pipeline.setAligning(false);
    this.hud.setVisible(!this.stage.frozen && !this.loft.frozen && !this.deep.frozen && !this.mine.frozen);
    return true;
  }

  /** Hibakereséshez: mire néz a játékos. */
  get aimed(): Target | undefined { return this.target; }
  get isOpening(): boolean { return this.opening !== undefined; }

  /** Mennyire takar a fekete kép a fejezet elején. */
  private get openingDark(): number {
    return this.opening ? 1 - THREE.MathUtils.smoothstep(this.opening.time, CHAPTER2.open.hold, CHAPTER2.open.hold + CHAPTER2.open.fade) : 0;
  }

  private effect(id: SequenceEffect): void {
    if (id === LOAD_MARCI_AT) void this.stage.load();
    if (id === 'approach') this.stage.approach();
    if (id === 'doorbell') this.stage.ring();
    if (id === 'callIn') this.stage.callIn();
    this.director.effect(id);
    if (id === 'reflectionStart') this.startReflection();
    // A por csak annak látszik, aki a kamrában áll.
    if (id === 'dust' && roomAt(this.player.position.x, this.player.position.z, this.player.position.y) === 'pantry') this.dust.start();
  }

  /** A koppanás után a tűz az ablakban is látszik. */
  private get reflecting(): boolean { return isChapter4(this.story.state) || isChapter5(this.story.state) ? false : isChapter3(this.story.state) ? !this.world.inAttic && !this.world.underground : isChapter2(this.story.state) ? !this.stage.garden.active : ['aftermath', 'reflection', 'end'].includes(this.story.state.beat); }
  private get ended(): boolean { return this.story.state.beat === 'end' && !isChapter3(this.story.state) && !isChapter4(this.story.state) && !isChapter5(this.story.state); }
  /** A záró jelenet és a vége alatt a játékos nem irányít. */
  private get scripted(): boolean { return this.ended || this.story.sequence === 'reflection' || this.stage.garden.black || this.loft.ending !== undefined || this.mine.ending !== undefined || this.fire.ending !== undefined || this.fire.fainted; }
  /** A záró jelenet pillanata, különben `undefined`. */
  private get closing(): ReflectionPose | undefined {
    return this.story.sequence === 'reflection' ? reflectionPose(this.story.sequenceTime, this.endPose) : undefined;
  }

  /** Dani magától veszi elő a fényképet: ami a kezében volt, leteszi. */
  private startReflection(): void {
    if (this.align.active) { this.align.cancel(); this.endAlign(); }
    if (this.inspector.active) this.closeInspector();
    this.hud.setTarget(false);
    this.hud.setVisible(false);
    this.reflection.capture(this.pipeline.renderer, this.scene);
  }

  /** Fekete kép és cím az elején meg a végén; a záró jelenet tükörképe és fényképe. */
  private updateScreen(): void {
    const { closing, ended } = this;
    const { white } = this.hunt.eviction;
    this.blackout.set(ended || closing?.black || this.stage.garden.black ? 1 : Math.max(this.prologue.darkness, this.openingDark, this.hunt.dark, this.loft.ending?.dark ?? 0, this.mine.ending?.dark ?? 0, this.mine.chase.dark, this.fire.dark, white), white);
    this.pipeline.setChoke(this.fire.held);
    this.syncKeys();
    this.blackout.setTitle(this.fire.ending?.title ? TEXTS5['title.chapter5'] : this.mine.ending?.title ? TEXTS4['title.chapter4'] : this.loft.ending?.title ? TEXTS3['title.chapter3'] : ended || closing?.title || this.stage.garden.title ? (isChapter2(this.story.state) ? TEXTS2['title.chapter2'] : TEXTS['title.chapter1']) : this.prologue.title ? TEXTS['title.game'] : undefined);
    if (this.wasClosing !== (closing !== undefined)) {
      this.wasClosing = closing !== undefined;
      this.pipeline.setAligning(closing !== undefined);
      if (!closing) { this.inspector.release(); this.hud.setVisible(!this.ended); }
    }
    // A tűz melegétől leolvadt a jégvirág.
    this.world.fadeFrost(closing ? THREE.MathUtils.lerp(1, REFLECTION.frostLevel, closing.room) : this.fire.active ? 0 : 1);
    if (closing) this.reflection.show(closing, this.camera);
    else this.reflection.showFigure(this.figure, this.camera);
  }

  private syncKeys(): void { this.hud.setKeys(this.started && !this.paused ? this.keyContext() : undefined); }

  /** Melyik gombok élnek most: ugyanabban a sorrendben dönt, mint a `press`. */
  private get keyMode(): KeyMode {
    const { stage, loft, deep, hunt, prologue, align, measure } = this;
    if (this.scripted || this.opening) return 'wait';
    if (stage.frozen) return stage.conversation.choosing ? 'choose' : this.subtitles.busy ? 'speech' : 'wait';
    if (loft.frozen) return loft.dialing ? 'lock' : loft.diary.isOpen ? 'diary' : 'wait';
    if (deep.frozen) return deep.listening ? 'listen' : 'wait';
    if (this.mine.frozen) return this.mine.keyMode;
    if (this.fire.frozen) return this.fire.call.conversation.choosing ? 'answer' : this.subtitles.busy ? 'speech' : 'wait';
    if (hunt.frozen) return hunt.hiding ? 'hide' : 'wait';
    if (prologue.onSite) return prologue.reading ? 'sms' : prologue.stuck ? 'stuck' : prologue.seated ? 'seat' : prologue.frozen ? 'wait' : 'stroll';
    if (this.notebook.isOpen) return 'notebook';
    if (this.inspector.active) return loft.holdsDiary ? 'book' : 'inspect';
    if (align.active) return align.choosing ? 'tags' : align.cinematic ? 'wait' : 'align';
    if (measure.active) return measure.phase === 'sliding' ? 'sliding' : measure.phase === 'lowering' ? 'lowering' : 'wait';
    return 'walk';
  }

  private keyContext(): KeyContext {
    const { state } = this.story, { keys, keyMode: mode, loft } = this, { phone } = this.hunt;
    const switches = mode === 'lock' || (mode !== 'wait' && mode !== 'tags' && !this.mine.frozen && !loft.frozen && !this.stage.frozen && !this.deep.frozen && !this.fire.frozen && (isChapter4(state) || isChapter5(state) || (isChapter3(state) ? state.flags['phone'] === true : this.hunt.ready)));
    keys.mode = mode;
    keys.act = ['walk', 'stroll', 'seat', 'hide', 'tags'].includes(mode) ? this.actWord : '';
    keys.photo = mode === 'reading' ? this.mine.compares : state.clues.includes('photo');
    keys.phone = switches ? (phone.on ? 'on' : 'off') : undefined;
    keys.phoneDue = loft.phoneDue || this.deep.phoneDue || this.mine.phoneDue;
    keys.crouchDue = this.fire.choking;
    keys.zoom = this.zooms && mode !== 'diary';
    keys.count = mode === 'answer' ? (this.fire.frozen ? this.fire.call.conversation.size : this.mine.options) : mode === 'choose' ? this.stage.conversation.size : this.notebook.spreads;
    return keys;
  }

  /** A jég reccsenésétől látszik az alak a nappali ablakában. A múlt képén nincs ott. */
  private fadeFigure(dt: number): void {
    const { beat, beatSeconds } = this.story.state;
    const there = beat === 'aftermath' && beatSeconds >= WINDOW_CALL.delay && !this.align.active;
    this.figure = there ? Math.min(1, this.figure + dt / WINDOW_CALL.figureFade) : 0;
  }

  /** Tárgy vagy a családi kép van a játékos kezében. */
  private get handsFull(): boolean { return this.inspector.active !== undefined || this.align.active; }

  /** A fotóillesztés egy lépése: a nyom akkor van meg, amikor megjelenik a múlt. */
  private updateAlign(dt: number): void {
    const { align, view, player } = this;
    if (!align.active) return;
    view.x = player.position.x;
    view.z = player.position.z;
    view.yaw = this.yaw;
    view.pitch = this.pitch;
    const wasPast = align.pastVisible, miners = align.setup === MINERS_SETUP, sought = align.phase === 'seeking';
    const event = align.update(dt, view);
    if (miners && sought && align.phase === 'snapping') this.story.send({ type: 'photo:aligned' });
    if (align.pastVisible !== wasPast) {
      this.world.setPast(align.pastVisible);
      if (miners) this.stepIntoPast(align.pastVisible);
    }
    if (event === 'past' && !miners) this.story.send({ type: 'clue:found', id: 'familyPhoto' });
    this.director.alignHum(align.phase === 'seeking' || align.phase === 'snapping' ? align.score : 0);
    this.pipeline.setPast(align.blend);
    if (event === 'done') this.endAlign();
  }

  /** SPEC-4 6.3: a múltban a játékos a fényképezőgép helyén áll, körülnézhet, és kampót választ. Elejétől a végéig a kép nézete fedi, így az átmenet nem látszik. */
  private stepIntoPast(on: boolean): void {
    const { phone } = this.hunt, { yaw, pitch } = this.align.setup;
    this.yaw = yaw;
    this.pitch = pitch;
    this.hud.setVisible(on);
    if (on) { this.phoneBefore = phone.on; phone.on = false; } else if (this.phoneBefore !== undefined) { phone.on = this.phoneBefore; this.phoneBefore = undefined; }
  }

  private pickTag(): void {
    const number = aimedTag(this.camera.position, this.yaw, this.pitch);
    if (number !== undefined) this.story.send({ type: 'tag:picked', number });
  }

  private startAlign(setup: AlignSetup = FAMILY_SETUP): void {
    this.align.open(setup);
    this.pipeline.setAligning(true);
    this.setBlocking(true);
    this.syncTakeables();
  }

  private endAlign(): void {
    if (this.phoneBefore !== undefined) this.stepIntoPast(false);
    this.world.setPast(false);
    this.pipeline.setPast(0);
    this.pipeline.setAligning(false);
    this.director.alignHum(0);
    this.setBlocking(false);
    this.syncTakeables();
  }

  private startMeasure({ kind, print }: Found): void {
    const { state } = this.story, other = kind === 'old' ? MEASURED.marci : MEASURED.old;
    this.measure.open(print, kind, kind !== 'own' && state.flags[other] === true);
    this.audio.play('ruler');
    this.setBlocking(true);
  }

  /** A nyommérés egy lépése. Az összevetés pillanata a nyom. */
  private updateMeasure(dt: number): void {
    const { measure, input } = this;
    if (!measure.active) return;
    measure.slide(input.axis('KeyA', 'KeyD') * MEASURE.keySpeed * dt);
    const event = measure.update(dt, this.subtitles.busy);
    if (event === 'measured') { this.audio.play('ruler'); this.story.send({ type: 'print:measured', print: measure.kind }); }
    if (event === 'compared') this.story.send({ type: 'clue:found', id: 'bootPrint' });
    if (event === 'done') this.endMeasure();
  }

  private endMeasure(): void { this.setBlocking(false); }

  private begin(mode: StartMode): void {
    this.started = true;
    const save = mode === 'continue' ? this.saved : null;
    if (save) this.restore(save);
    const story = save?.story;
    if (mode === 'chapter2') this.openChapter2();
    else if (mode === 'chapter3') this.openChapter3();
    else if (mode === 'chapter4') this.openChapter4();
    else if (mode === 'chapter5') this.openChapter5();
    else if (!story) this.story.start(initialStory());
    else if (isChapter5(story)) this.startChapter5(story);
    else if (isChapter4(story)) { if (story.beat === 'end') this.openChapter5(story); else this.startChapter4(story); }
    else if (isChapter3(story)) { if (story.beat === 'end') this.openChapter4(story); else this.startChapter3(story); }
    else if (isChapter2(story)) { if (story.beat === 'end') this.openChapter3(story); else this.startChapter2(story); }
    else if (story.beat === 'end') this.openChapter2(story);
    else this.story.start(story);
    this.syncPrologue();
    this.syncTakeables();
    // Az első képkocka már a jelenet szerint sötét, nem villan be a kép.
    this.updateScreen();
    this.trial?.begin();
  }

  private restore(save: Save): void {
    const p = save.player;
    // A régi mentésekben a padlás a háztól odébb állt.
    const { oldShift, rise } = ATTIC, moved = save.chapter < 4 && p.x > oldShift && p.x < oldShift + HOUSE.width;
    this.player.teleport(moved ? p.x - oldShift : p.x, p.z, moved ? rise : p.y);
    this.yaw = p.yaw;
    this.pitch = p.pitch;
    this.world.restoreDoors(save.openDoors, this.player.position);
    if (save.lamps) this.world.restoreLamps(save.lamps);
    this.director.sync();
  }

  private save(story: AnyStory): void {
    // Gábor jeleneteit az elejükről lehet folytatni. Aki a körbejárás közben lép ki, a kulcs hangjától folytatja: az akkori mentés marad. Miután elhajtott, újra lehet menteni.
    if (this.trial || (isChapter3(story) && story.beat === 'hunt') || (isChapter4(story) && story.beatSeconds > 0 && (story.beat === 'gabor' || (story.beat === 'chase' && !story.flags['plowGone'])))) return;
    const { x, y, z } = this.player.position;
    const world = {
      player: { x, y, z, yaw: this.yaw, pitch: this.pitch },
      openDoors: this.world.openDoors(), lamps: this.world.litLamps(), savedAt: new Date().toISOString(),
    };
    writeSave(isChapter5(story) ? { version: 5, chapter: 5, story, ...world } : isChapter4(story) ? { version: 4, chapter: 4, story, ...world } : isChapter3(story) ? { version: 3, chapter: 3, story, ...world } : isChapter2(story) ? { version: 2, chapter: 2, story, ...world } : { version: 1, chapter: 1, story, ...world });
  }

  private look(dx: number, dy: number): void {
    if (this.notebook.isOpen || this.scripted) return;
    if (this.loft.diary.isOpen) { this.loft.diary.move(dx * this.settings.sensitivity, dy * this.settings.sensitivity); return; }
    if (this.mine.frozen && !this.mine.looks) { if (this.mine.ledger.isOpen) this.mine.ledger.move(dx * this.settings.sensitivity, dy * this.settings.sensitivity); return; }
    if (this.loft.frozen || this.deep.frozen) return;
    if (this.measure.active) { this.measure.slide(dx * MEASURE.mouseSpeed * this.settings.sensitivity); return; }
    if (this.inspector.active) {
      if (this.input.keys.has('Mouse0')) this.inspector.rotate(dx, dy);
      return;
    }
    if ((this.align.cinematic && !this.align.choosing) || this.prologue.reading) return;
    const speed = (CAMERA.lookSpeed * this.settings.sensitivity) / this.zoom;
    this.yaw -= dx * speed;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * speed * (this.settings.invertY ? -1 : 1), -MAX_PITCH, MAX_PITCH);
    if (this.prologue.seated) this.yaw = this.prologue.limitYaw(this.yaw);
  }

  private press(code: string): void {
    if (this.scripted || this.opening) return;
    if (this.stage.frozen) { this.stage.press(code); return; }
    if (this.loft.frozen) { this.loft.press(code); return; }
    if (this.deep.frozen) { this.deep.press(code); return; }
    if (this.mine.frozen) { this.mine.press(code); return; }
    if (this.fire.frozen) { this.fire.call.press(code); return; }
    const { state } = this.story;
    if (code === 'KeyQ' && !this.align.cinematic && (isChapter4(state) || isChapter5(state) || (isChapter3(state) ? state.flags['phone'] : this.hunt.ready))) { this.switchPhone(); return; }
    if (this.hunt.frozen) { if (this.hunt.hiding && (code === 'KeyE' || code === 'Mouse0')) this.hunt.toggleHide(); return; }
    if (this.prologue.onSite) {
      if (code === 'KeyE' || code === 'Mouse0') this.prologue.act(code === 'KeyE');
      return;
    }
    if (this.notebook.isOpen) {
      if (code === 'Tab' || code === 'KeyE') this.closeNotebook(); else this.notebook.press(code);
    } else if (this.inspector.active) {
      if (this.loft.holding) this.loft.press(code);
      else if (code === 'KeyE' || (code === 'KeyF' && this.inspector.active === 'photo')) this.closeInspector();
    } else if (this.align.active) {
      if (this.align.choosing) { if (code === 'KeyE' || code === 'Mouse0') this.pickTag(); }
      else if ((code === 'KeyE' || (code === 'KeyF' && this.align.setup === MINERS_SETUP)) && this.align.close()) this.endAlign();
    } else if (this.measure.active) {
      if (code === 'KeyE') this.measure.close();
    } else if (code === 'Tab') this.openNotebook();
    else if (code === 'KeyF') { if (this.story.state.clues.includes('photo')) { if (this.mine.inCorridor) this.startAlign(MINERS_SETUP); else this.openInspector('photo'); } }
    else if (code === 'KeyE' || code === 'Mouse0') this.act();
  }

  private act(): void {
    const door = this.target?.door, lamp = this.target?.lamp, second = isChapter2(this.story.state);
    if (this.target?.site === 'shaft') this.story.send({ type: 'shaft:tried' });
    else if (this.target?.site) this.mine.use(this.target.site);
    else if (this.target?.person) this.stage.talk();
    else if (this.target?.print) this.startMeasure(this.target.print);
    else if (this.target?.thing === 'wardrobe') this.hunt.toggleHide();
    else if (this.target?.thing) this.useThing(this.target.thing);
    else if (lamp) {
      this.switchLamp(lamp);
    } else if (door) {
      if (this.mine.bolts(door) === 'due') { this.mine.signal.bolt(true); return; }
      if (this.stage.refuses(door)) return;
      if (this.fire.opens(door)) return;
      if (this.fire.refuses(door)) { this.director.locked(door); return; }
      if (this.mine.refuses(door)) { this.director.locked(door); return; }
      if (door.id === 'front' && this.visit.unlock(door)) this.audio.play('lock_turn', { at: { x: door.x, y: 1, z: door.z } });
      if (!door.toggle()) {
        this.director.locked(door);
        if (second && door.id === 'back' && !this.subtitles.busy) this.subtitles.say('backDoor.no');
      } else if (second && door.isOpen) this.story.send({ type: 'door:opened', id: door.id });
    }
    else if (this.target?.clue) {
      const { clue } = this.target;
      if (clue === 'photo') this.openInspector('photo');
      if (clue === 'familyPhoto') this.startAlign();
      if (clue === 'backDoor') this.rattle('back');
      // A fénykép a hátlap elolvasásakor, a családi kép az illesztéskor lesz nyom.
      if (clue !== 'photo' && clue !== 'familyPhoto') this.story.send({ type: 'clue:found', id: clue });
    }
  }

  private useThing(thing: Exclude<ThingId, 'wardrobe'>): void {
    if (this.fire.use(thing)) return;
    if (isThing2(thing)) {
      if (!isChapter3(this.story.state)) this.stage.use(thing);
      else if (thing === 'phone' && !this.subtitles.busy) this.subtitles.say('phone.dead');
    } else if (isBelowThing(thing)) this.deep.use(thing);
    else if (thing !== 'fuelCan' && thing !== 'album') this.loft.use(thing);
  }

  private rattle(doorId: string): void {
    const door = this.world.doors.find((d) => d.id === doorId);
    if (door) this.director.locked(door);
  }

  private openNotebook(): void {
    this.audio.setRunning(false);
    const { state } = this.story;
    this.notebook.open(isChapter5(state) ? clueLog5(state) : isChapter4(state) ? clueLog4(state) : isChapter3(state) ? clueLog3(state) : isChapter2(state) ? clueLog2(state) : clueLog(state));
    this.setBlocking(true);
  }

  private closeNotebook(): void {
    this.notebook.close();
    this.audio.setRunning(true);
    this.setBlocking(false);
  }

  private openInspector(id: Inspectable): void {
    this.placeCamera();
    this.inspector.open(id, this.camera);
    this.pipeline.setInspecting(true);
    this.setBlocking(true);
    this.syncTakeables();
  }

  private closeInspector(): void {
    // Aki hamar leteszi a lapot, az is látta, mi áll rajta.
    const { active } = this.inspector;
    if (isSheet(active)) this.story.send({ type: 'clue:found', id: active });
    this.inspector.close();
    this.pipeline.setInspecting(false);
    this.setBlocking(false);
    this.syncTakeables();
  }

  private setBlocking(on: boolean): void {
    this.hud.setTarget(false);
    this.hud.setVisible(!on);
    this.story.send({ type: 'ui:blocking', on });
  }

  /** A kézben lévő tárgy nincs a helyén; az elolvasott fénykép Daninál marad. */
  private syncTakeables(): void {
    this.world.decor.girl.visible = this.inspector.active !== 'girlPhoto';
    this.world.papers.sync(this.inspector.active);
    for (const [clue, mesh] of Object.entries(this.world.props.takeable)) {
      const held = clue === 'familyPhoto' ? this.align.active : this.inspector.active === clue;
      mesh.visible = !held && !(clue === 'photo' && this.story.state.clues.includes('photo'));
    }
  }

  /** Az 1. fejezetben végig rajta van a kabát, a 2.-ban a fogason lóg, amíg fel nem veszi. */
  private syncCoat(): void {
    const { state } = this.story, worn = !isChapter2(state) || state.flags['coat'] === true, { coat } = this.world.props;
    this.body.wearCoat(worn);
    if (coat.visible !== worn) return;
    coat.visible = !worn;
    this.world.shadowsDirty = true;
  }

  private readMove(): void {
    const { input, move } = this;
    const free = !this.inspector.active && !this.measure.active && !this.align.cinematic && !this.scripted && !this.prologue.frozen && !this.stage.frozen && !this.hunt.frozen && !this.loft.frozen && !this.deep.frozen && !this.mine.frozen && !this.fire.frozen;
    move.forward = free ? input.axis('KeyS', 'KeyW') : 0;
    move.right = free ? input.axis('KeyA', 'KeyD') : 0;
    move.fast = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
    // A telefonnál guggolva beszél: a füst fölötte marad.
    move.crouch = input.keys.has('KeyC') || this.fire.frozen;
  }

  private aim(): void {
    this.actWord = '';
    if (this.align.choosing) {
      this.target = undefined;
      const on = aimedTag(this.camera.position, this.yaw, this.pitch) !== undefined;
      if (on) this.actWord = TEXTS4['action.mark']!;
      this.hud.setTarget(on, this.actWord);
      return;
    }
    if (this.handsFull || this.measure.active || this.scripted || this.stage.frozen || this.loft.frozen || this.deep.frozen || this.mine.frozen || this.fire.frozen || this.opening) { this.target = undefined; return; }
    if (this.hunt.frozen) {
      this.target = undefined;
      if (this.hunt.hiding) this.actWord = TEXTS3['action.leave']!;
      this.hud.setTarget(this.hunt.hiding, this.actWord);
      return;
    }
    if (this.prologue.onSite) {
      const { prompt } = this.prologue;
      this.target = undefined;
      if (prompt) this.actWord = TEXTS[prompt]!;
      this.hud.setTarget(prompt !== undefined, this.actWord);
      return;
    }
    this.target = this.interactor.pick(this.camera.position, this.yaw, this.pitch, this.story.state.clues, this.extrasNow(), this.mine.targets());
    if (this.target?.door && this.mine.bolts(this.target.door) === 'done') this.target = undefined;
    const door = this.target?.door;
    const lamp = this.target?.lamp;
    const word = door && this.mine.bolts(door) === 'due' ? 'action.bolt' : this.target?.person ? 'action.talk' : this.target?.print ? 'action.measure' : this.target?.thing === 'wardrobe' ? 'action.hide' : this.fire.keeps(this.target?.thing) ? 'action.rescue' : this.target?.thing === 'phone' ? 'action.call' : this.target?.thing === 'ladder' ? 'action.ladder' : this.target?.thing === 'pipe' && this.deep.listens ? 'action.listen' : this.target?.thing === 'climb' ? 'action.climb' : this.target?.thing === 'climbDown' ? 'action.climbDown' : this.target?.thing === 'coat' ? 'action.coat' : lamp ? (this.world.isLit(lamp) ? 'action.lampOff' : 'action.lampOn') : door ? (door.isOpen ? 'action.close' : 'action.open') : this.target?.site?.startsWith('switch:') ? 'action.switch' : this.target?.site?.startsWith('signal:') ? 'action.mark' : this.target?.site === 'recorder' && isChapter4(this.story.state) && this.story.state.switches.machines ? 'action.rewind' : 'action.look';
    if (this.target) this.actWord = TEXTS[word] ?? TEXTS2[word] ?? TEXTS3[word] ?? TEXTS4[word] ?? TEXTS5[word] ?? '';
    this.hud.setTarget(this.target !== undefined, this.actWord);
  }

  private switchPhone(): void {
    const { phone } = this.hunt;
    phone.on = !phone.on;
    this.loft.phoneUsed();
    this.audio.play('light_switch', { at: this.camera.position, volume: PHONE_LIGHT.clickVolume });
  }

  private switchLamp(room: string): void {
    this.world.toggleLamp(room);
    this.director.lightSwitch(room);
  }

  private extrasNow(): Extras | undefined {
    if (this.fire.active) { this.extras.things = this.fire.targets(this.loft.targets()); this.extras.person = this.extras.prints = undefined; return this.extras; }
    if (this.loft.active) { this.extras.things = this.world.underground ? this.deep.targets() : this.loft.targets(); if (isHunted(this.story.state)) for (const t of this.hunt.things) this.loft.things.add(t); this.extras.person = this.extras.prints = undefined; return this.extras; }
    if (this.hunt.ready) { this.extras.things = this.hunt.things; this.extras.person = this.extras.prints = undefined; return this.extras; }
    if (!isChapter2(this.story.state)) return undefined;
    this.extras.things = this.stage.targets();
    this.extras.person = this.stage.person();
    this.extras.prints = this.stage.prints();
    return this.extras;
  }

  private placeCamera(): void {
    // Vizsgálat közben a kamera áll, különben a tárgy elcsúszna előle.
    if (this.inspector.active) return;
    if (!this.started) { this.placeMenuCamera(); return; }
    const { position, eyeY, strides, speed } = this.player;
    this.camera.position.set(position.x, eyeY + (this.settings.headBob ? headBobOffset(strides, speed) : 0), position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.hunt.placeCamera(this.camera);
    const { jolt } = this;
    // Aki a fejmozgást kikapcsolta, annak a kép sem rándul meg.
    if (jolt > 0 && this.settings.headBob) {
      this.camera.position.y -= KNOCK_JOLT.drop * jolt;
      this.camera.rotation.x += THREE.MathUtils.degToRad(KNOCK_JOLT.pitchDeg) * jolt * Math.sin(this.story.sequenceTime * KNOCK_JOLT.frequency);
    }
    const { shake } = this.mine.signal, { jolt: kick } = CHAPTER4.visit;
    if (shake && this.settings.headBob) {
      this.camera.position.y -= kick.drop * Math.abs(shake);
      this.camera.rotation.x += THREE.MathUtils.degToRad(kick.pitchDeg) * shake;
    }
    if (this.prologue.seated) this.prologue.placeCamera(this.camera);
    const { closing } = this;
    if (closing) this.blendCamera(closing.camera, REFLECTION.camera, WINDOW_POSE, REFLECTION.verticalFovDeg);
    else if (this.measure.active) this.blendCamera(this.measure.blend, this.measure.camera, this.measure.pose, MEASURE.camera.verticalFovDeg);
    else if (this.loft.blend > 0) this.blendCamera(this.loft.blend, this.loft.camera, this.loft.pose, this.loft.fov ?? this.fov);
    else if (this.deep.blend > 0) this.blendCamera(this.deep.blend, this.deep.camera, this.deep.pose, CELLAR.listen.verticalFovDeg);
    else if (this.mine.recorder.blend > 0) this.blendCamera(this.mine.recorder.blend, this.mine.recorder.camera, this.mine.recorder.pose, CHAPTER4.recorder.view.verticalFovDeg);
    else if (this.mine.cassette.blend > 0) this.blendCamera(this.mine.cassette.blend, this.mine.cassette.camera, this.mine.cassette.pose, CHAPTER4.cassette.view.verticalFovDeg);
    else { const { align } = this, { setup } = align; this.blendCamera(align.blend, setup.camera, align.choosing ? this : setup, setup.verticalFovDeg); }
    this.ruler.update(this.measure, this.world.printMaterials.marci);
    this.familyPhoto.update(this.align, this.camera);
    this.minersOverlay.update(this.align, this.camera);
    if (closing) this.inspector.hold(this.camera, closing.photoUp, closing.photoBeside);
    else if (this.opening?.photo) this.inspector.hold(this.camera, 1 - THREE.MathUtils.smoothstep(this.opening.time, CHAPTER2.open.photoDown, CHAPTER2.open.photoDown + CHAPTER2.open.photoTime), 0);
  }

  /** A jobb gombbal bármire ráközelíthet, kivéve ahol a jelenet vagy az illesztés viszi a képet, és a kézbe vett vagy kinyitott iratokat. */
  private get zooms(): boolean {
    return !this.scripted && !this.opening && !this.closing && !this.ended && (this.align.choosing || (!this.align.active && this.align.blend === 0)) && !this.measure.active && !this.mine.frozen && !this.inspector.active && !this.notebook.isOpen;
  }

  private updateZoom(dt: number): void {
    const wanted = this.zooms && this.input.keys.has('Mouse2') ? ZOOM.times : 1;
    this.zoom = Math.abs(wanted - this.zoom) < ZOOM.still ? wanted : THREE.MathUtils.damp(this.zoom, wanted, ZOOM.follow, dt);
  }

  /** Dani teste csak akkor látszik, amikor a kamera a szemében van. */
  private moveBody(delta: number): void {
    const { body, player, world } = this;
    this.hunt.phone.update(delta, this.camera, this.started && !this.hunt.hiding && !this.hunt.eviction.frozen);
    body.object.visible = this.started && !this.hunt.hiding && !this.prologue.seated && !this.closing && !this.ended && !this.loft.bodyless && !this.deep.frozen && !this.mine.recorder.active && !this.mine.cassette.active && !this.align.active && this.align.blend === 0 && !this.measure.active;
    if (body.object.visible) body.update(Math.min(delta, PHYSICS.maxFrameDelta), player, this.camera.position, this.yaw, this.pitch, world.probes, world.shownLamps());
  }

  /** A főmenü mögött a ház látszik az udvarról. */
  private placeMenuCamera(): void {
    const { camera } = this;
    camera.position.copy(MENU.camera);
    camera.rotation.set(THREE.MathUtils.degToRad(MENU.pitchDeg), THREE.MathUtils.degToRad(MENU.yawDeg), 0);
    const fov = verticalFov(MENU.horizontalFovDeg, camera.aspect);
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }

  /** A játékos szemétől a megadott nézőpontig viszi a kamerát, a látószöggel együtt. */
  private blendCamera(t: number, at: THREE.Vector3Like, pose: { yaw: number; pitch: number }, fov: number): void {
    const { camera } = this;
    const next = zoomedFov(THREE.MathUtils.lerp(this.fov, fov, t), this.zoom);
    if (camera.fov !== next) { camera.fov = next; camera.updateProjectionMatrix(); }
    if (t === 0) return;
    const { position, rotation } = camera;
    position.set(THREE.MathUtils.lerp(position.x, at.x, t), THREE.MathUtils.lerp(position.y, at.y, t), THREE.MathUtils.lerp(position.z, at.z, t));
    // A rövidebb irányba fordul, akárhányszor fordult már körbe a játékos.
    const turn = Math.atan2(Math.sin(pose.yaw - rotation.y), Math.cos(pose.yaw - rotation.y));
    rotation.set(THREE.MathUtils.lerp(rotation.x, pose.pitch, t), rotation.y + turn * t, 0);
  }

  private resize(): void {
    this.fov = this.camera.fov = verticalFov(this.settings.fov, innerWidth / innerHeight);
    this.pipeline.setSize(innerWidth, innerHeight);
  }
}

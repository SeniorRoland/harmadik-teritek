import * as THREE from 'three';
import { AudioEngine } from '../audio/AudioEngine';
import { SoundDirector } from '../audio/SoundDirector';
import { CAMERA, FAMILY_PHOTO_ALIGN, KNOCK_JOLT, LIGHTMAP, MENU, PHYSICS, PLAYER, PROLOGUE, REFLECTION, SETTINGS, WINDOW_CALL } from '../config';
import { Inspector, type Inspectable } from '../interact/Inspector';
import { Interactor, type Target } from '../interact/Interactor';
import { familyPhotoPose, PhotoAlign, type View } from '../interact/PhotoAlign';
import { createInspectMaterials } from '../interact/photoTextures';
import { verticalFov } from '../player/fov';
import { headBobOffset } from '../player/HeadBob';
import { type MoveInput, PlayerController } from '../player/PlayerController';
import { FamilyPhoto } from '../render/FamilyPhoto';
import { BASE_LAYER, LightmapMixer } from '../render/LightmapMixer';
import { createPipeline, type Pipeline } from '../render/pipeline';
import { SEPIA_GLSL } from '../render/sepia';
import { captureProbes } from '../render/probes';
import { drawWallArt } from '../render/wallArt';
import { loadQuality, QUALITY, type QualityLevel, QualityProbe, saveQuality } from '../render/quality';
import { drawMinersPhoto } from '../render/MinersPhoto';
import { disposeModel } from '../world/faces';
import { WindowReflection } from '../render/WindowReflection';
import { knockJolt } from '../sequences/KnockJolt';
import { createReflectionPose, reflectionPose, type ReflectionPose } from '../sequences/ReflectionSequence';
import { PrologueStage } from '../sequences/PrologueStage';
import type { SequenceEffect } from '../sequences/Sequencer';
import { clueLog } from '../story/ClueLog';
import { TEXTS } from '../story/chapter1/texts.hu';
import { initialStory } from '../story/StoryMachine';
import type { BeatId, StoryState } from '../story/types';
import { Blackout } from '../ui/Blackout';
import { Hud } from '../ui/Hud';
import { Notebook } from '../ui/Notebook';
import { Menu, type StartMode } from '../ui/Menu';
import { Subtitles } from '../ui/Subtitles';
import { Dust } from '../world/Dust';
import { Lighting } from '../world/Lighting';
import { roomAt } from '../world/rooms';
import { World } from '../world/World';
import { isInsideHouse } from '../world/layout';
import { Village } from '../world/Village';
import { ZoneTracker } from '../world/zones';
import { loadAssets } from './Assets';
import { Input } from './Input';
import { loadSave, type SaveV1, writeSave } from './Save';
import { loadSettings, saveSettings } from './Settings';
import { StoryRunner } from './StoryRunner';

const MAX_PITCH = Math.PI / 2 - 0.02;
const PHOTO_POSE = familyPhotoPose();
/** Dél felé néz, az ablakra. */
const WINDOW_POSE = { yaw: Math.PI + THREE.MathUtils.degToRad(REFLECTION.turnDeg), pitch: 0 };

/** A befejezett fejezetet nincs mit folytatni. */
const unfinished = (save: SaveV1 | null): SaveV1 | null => (save?.story.beat === 'end' ? null : save);

export class Game {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, CAMERA.near, CAMERA.far);
  readonly pipeline: Pipeline;
  readonly input: Input;
  readonly world = new World();
  readonly player = new PlayerController(this.world.colliders);
  readonly audio = new AudioEngine(this.camera, this.world);
  readonly story = new StoryRunner({
    say: (id) => this.subtitles.say(id),
    save: (state) => this.save(state),
    effect: (id) => this.effect(id),
    setRadio: (on) => this.director.setRadio(on),
    hintSound: (clue) => this.director.hintSound(clue),
  });
  readonly inspector = new Inspector(createInspectMaterials());
  readonly notebook = new Notebook();
  readonly align = new PhotoAlign();
  readonly familyPhoto = new FamilyPhoto();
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
  private figure = 0;
  private readonly mixers: LightmapMixer[] = [];
  private readonly saved = unfinished(loadSave());
  private readonly timer = new THREE.Timer();
  private readonly director = new SoundDirector(this.world, this.player, this.audio);
  private readonly lighting = new Lighting(this.scene);
  private readonly village = new Village(this.world.surfaces);
  private readonly dust = new Dust();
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
  readonly subtitles = new Subtitles((text, who) => {
    if (who && this.trial) this.trial.spoke(text, who); else this.audio.speak(text);
  });
  private readonly blackout = new Blackout();
  private readonly menu = new Menu({
    hasSave: this.saved !== null, settings: this.settings, quality: () => this.quality,
    setQuality: (q) => { this.probe = undefined; this.setQuality(q); saveQuality(q); },
    changed: () => { saveSettings(this.settings); this.applySettings(); },
  });
  private readonly hud = new Hud();
  private readonly interactor = new Interactor(this.world);
  private readonly zones = new ZoneTracker((zone, inside) => {
    if (zone !== 'behindHouse') this.story.send({ type: inside ? 'zone:enter' : 'zone:leave', zone });
    else if (inside) this.story.send({ type: 'clue:found', id: 'yardSnow' });
  });
  private readonly move: MoveInput = { forward: 0, right: 0, fast: false, crouch: false };
  private readonly view: View = { x: 0, z: 0, yaw: 0, pitch: 0 };
  private readonly endPose = createReflectionPose();
  private target: Target | undefined;
  /** A játékos függőleges látószöge, az ablak alakjából. */
  private fov = 60;

  constructor(canvas: HTMLCanvasElement) {
    this.scene.add(this.world.object, this.village.object, this.prologue.object, this.dust.object, this.audio.object, this.camera, this.reflection.glass);
    this.player.teleport(PLAYER.start.x, PLAYER.start.z);
    this.camera.rotation.order = 'YXZ';
    this.pipeline = createPipeline(canvas, this.scene, this.inspector.scene, this.camera, this.quality);
    this.setQuality(this.quality);
    this.inspector.scene.add(this.familyPhoto.overlay);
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
    this.input.onWheel = (delta) => { if (this.inspector.active) this.inspector.zoom(delta); };
    this.input.onPress = (code) => this.press(code);
    // Ha az egérzár bármi okból megszűnik, a játék mindig megáll.
    this.input.onLockChange = (locked) => {
      this.paused = !locked;
      this.menu.setVisible(!locked);
      this.hud.setVisible(locked && !this.notebook.isOpen && !this.handsFull && !this.scripted && !this.prologue.reading);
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
    const { house, ground, faces } = await loadAssets(this.world, (done) => this.menu.setProgress(done * 0.95));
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
      else this.world.decor.setArt(drawWallArt(renderer, faces.antal));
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
    await renderer.compileAsync(this.scene, this.camera);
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
    for (const { shadow } of [this.world.fire.light, this.world.lamps.light]) {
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
      this.world.animate(delta, this.camera.position, innerHeight * this.pipeline.renderer.getPixelRatio(), this.reflecting, this.closing?.flare);
      this.prologue.animate(delta);
      this.village.update(delta, isInsideHouse(this.camera.position.x, this.camera.position.z, 0));
      this.lighting.update(delta);
      this.dimLamps();
      if (this.world.lampsDirty) this.applyLamps();
      if (this.world.shadowsDirty) {
        this.world.shadowsDirty = false;
        this.world.movedShadow = undefined;
        this.pipeline.renderer.shadowMap.needsUpdate = true;
      }
      const { fire, lamps, movedShadow } = this.world;
      if (movedShadow) {
        this.world.movedShadow = undefined;
        this.pipeline.renderer.shadowMap.needsUpdate = true;
        (movedShadow === 'fire' ? lamps : fire).light.shadow.autoUpdate = false;
      }
      this.reflection.render(this.pipeline.renderer, this.camera);
      this.pipeline.composer.render(delta);
      fire.light.shadow.autoUpdate = lamps.light.shadow.autoUpdate = true;
      this.frames++;
    });
  }

  /** Egy képkockányi játékidő. Nyitott napló mellett áll az idő. */
  update(delta: number): void {
    if (this.notebook.isOpen) return;
    const dt = Math.min(delta, PHYSICS.maxFrameDelta);
    this.updatePrologue(dt);
    this.readMove();
    this.world.update(dt, this.player, this.move, this.yaw);
    this.zones.update(this.player.position.x, this.player.position.z);
    this.director.update();
    this.audio.update(dt, this.player.position.x, this.player.position.z);
    this.dust.update(dt);
    if (this.trial) this.trial.update(dt); else this.story.update(dt);
    this.subtitles.update(dt);
    if (this.inspector.update(dt)) this.story.send({ type: 'clue:found', id: 'photo' });

    this.updateAlign(dt);

    this.placeCamera();
    this.fadeFigure(dt);
    this.updateScreen();
    this.placeCamera();
    this.aim();
    // A cím után vissza a főmenübe: az oldal újratöltése mindent alaphelyzetbe tesz.
    if (this.ended && !this.leaving) { this.leaving = true; location.reload(); }
  }

  /** Hibakereséshez: a megadott lépés elejére ugrik, a nyomok megtartásával. */
  skipTo(beat: BeatId): void {
    this.subtitles.clear();
    this.audio.reset();
    this.zones.reset();
    if (this.align.active) { this.align.cancel(); this.endAlign(); }
    this.story.start({ ...this.story.state, beat, beatSeconds: 0, armedSeconds: 0 });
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
    prologue.update(dt, player.position, this.yaw, input.axis('KeyS', 'KeyW'), this.settings.reduceFlicker);
    if (prologue.onSite) this.director.drive(prologue.seated ? prologue.car : undefined);
    if (prologue.reading !== reading) this.hud.setVisible(!prologue.reading);
  }

  private effect(id: SequenceEffect): void {
    this.director.effect(id);
    if (id === 'reflectionStart') this.startReflection();
    // A por csak annak látszik, aki a kamrában áll.
    if (id === 'dust' && roomAt(this.player.position.x, this.player.position.z) === 'pantry') this.dust.start();
  }

  /** A koppanás után a tűz az ablakban is látszik. */
  private get reflecting(): boolean { return ['aftermath', 'reflection', 'end'].includes(this.story.state.beat); }
  private get ended(): boolean { return this.story.state.beat === 'end'; }
  /** A záró jelenet és a vége alatt a játékos nem irányít. */
  private get scripted(): boolean { return this.ended || this.story.sequence === 'reflection'; }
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
    this.blackout.set(ended || closing?.black ? 1 : this.prologue.darkness);
    this.blackout.setTitle(ended || closing?.title ? TEXTS['title.chapter1'] : this.prologue.title ? TEXTS['title.game'] : undefined);
    if (this.wasClosing !== (closing !== undefined)) {
      this.wasClosing = closing !== undefined;
      this.pipeline.setAligning(closing !== undefined);
      if (!closing) { this.inspector.release(); this.hud.setVisible(!this.ended); }
    }
    this.world.fadeFrost(closing ? THREE.MathUtils.lerp(1, REFLECTION.frostLevel, closing.room) : 1);
    if (closing) this.reflection.show(closing, this.camera);
    else this.reflection.showFigure(this.figure, this.camera);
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
    const wasPast = align.pastVisible;
    const event = align.update(dt, view);
    if (align.pastVisible !== wasPast) this.world.setPast(align.pastVisible);
    if (event === 'past') this.story.send({ type: 'clue:found', id: 'familyPhoto' });
    this.director.alignHum(align.phase === 'seeking' || align.phase === 'snapping' ? align.score : 0);
    this.pipeline.setPast(align.blend);
    if (event === 'done') this.endAlign();
  }

  private startAlign(): void {
    this.align.open();
    this.pipeline.setAligning(true);
    this.setBlocking(true);
    this.syncTakeables();
  }

  private endAlign(): void {
    this.world.setPast(false);
    this.pipeline.setPast(0);
    this.pipeline.setAligning(false);
    this.director.alignHum(0);
    this.setBlocking(false);
    this.syncTakeables();
  }

  private begin(mode: StartMode): void {
    this.started = true;
    const save = mode === 'continue' ? this.saved : null;
    if (save) this.restore(save);
    this.story.start(save?.story ?? initialStory());
    this.syncPrologue();
    this.syncTakeables();
    // Az első képkocka már a jelenet szerint sötét, nem villan be a kép.
    this.updateScreen();
    this.trial?.begin();
  }

  private restore(save: SaveV1): void {
    const p = save.player;
    this.player.teleport(p.x, p.z);
    this.yaw = p.yaw;
    this.pitch = p.pitch;
    this.world.restoreDoors(save.openDoors, this.player.position);
    if (save.lamps) this.world.restoreLamps(save.lamps);
    this.director.sync();
  }

  private save(story: StoryState): void {
    if (this.trial) return;
    const { x, y, z } = this.player.position;
    writeSave({
      version: 1, chapter: 1, story, player: { x, y, z, yaw: this.yaw, pitch: this.pitch },
      openDoors: this.world.openDoors(), lamps: this.world.litLamps(), savedAt: new Date().toISOString(),
    });
  }

  private look(dx: number, dy: number): void {
    if (this.notebook.isOpen || this.scripted) return;
    if (this.inspector.active) {
      if (this.input.keys.has('Mouse0')) this.inspector.rotate(dx, dy);
      return;
    }
    if (this.align.cinematic || this.prologue.reading) return;
    const speed = CAMERA.lookSpeed * this.settings.sensitivity;
    this.yaw -= dx * speed;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * speed * (this.settings.invertY ? -1 : 1), -MAX_PITCH, MAX_PITCH);
    if (this.prologue.seated) this.yaw = this.prologue.limitYaw(this.yaw);
  }

  private press(code: string): void {
    if (this.scripted) return;
    if (this.prologue.onSite) {
      if (code === 'KeyE' || code === 'Mouse0') this.prologue.act(code === 'KeyE');
      return;
    }
    if (this.notebook.isOpen) {
      if (code === 'Tab' || code === 'KeyE') this.closeNotebook();
    } else if (this.inspector.active) {
      if (code === 'KeyE' || (code === 'KeyF' && this.inspector.active === 'photo')) this.closeInspector();
    } else if (this.align.active) {
      if (code === 'KeyE' && this.align.close()) this.endAlign();
    } else if (code === 'Tab') this.openNotebook();
    else if (code === 'KeyF') { if (this.story.state.clues.includes('photo')) this.openInspector('photo'); }
    else if (code === 'KeyE' || code === 'Mouse0') this.act();
  }

  private act(): void {
    const door = this.target?.door, lamp = this.target?.lamp;
    if (lamp) {
      this.world.toggleLamp(lamp);
      this.director.lightSwitch(lamp);
    } else if (door) { if (!door.toggle()) this.director.locked(door); }
    else if (this.target?.clue) {
      const { clue } = this.target;
      if (clue === 'photo') this.openInspector('photo');
      if (clue === 'familyPhoto') this.startAlign();
      if (clue === 'backDoor') this.rattle('back');
      // A fénykép a hátlap elolvasásakor, a családi kép az illesztéskor lesz nyom.
      if (clue !== 'photo' && clue !== 'familyPhoto') this.story.send({ type: 'clue:found', id: clue });
    }
  }

  private rattle(doorId: string): void {
    const door = this.world.doors.find((d) => d.id === doorId);
    if (door) this.director.locked(door);
  }

  private openNotebook(): void {
    this.audio.setRunning(false);
    this.notebook.open(clueLog(this.story.state));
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
    for (const [clue, mesh] of Object.entries(this.world.props.takeable)) {
      const held = clue === 'familyPhoto' ? this.align.active : this.inspector.active === clue;
      mesh.visible = !held && !(clue === 'photo' && this.story.state.clues.includes('photo'));
    }
  }

  private readMove(): void {
    const { input, move } = this;
    const free = !this.inspector.active && !this.align.cinematic && !this.scripted && !this.prologue.frozen;
    move.forward = free ? input.axis('KeyS', 'KeyW') : 0;
    move.right = free ? input.axis('KeyA', 'KeyD') : 0;
    move.fast = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
    move.crouch = input.keys.has('KeyC');
  }

  private aim(): void {
    if (this.handsFull || this.scripted) { this.target = undefined; return; }
    if (this.prologue.onSite) {
      const { prompt } = this.prologue;
      this.target = undefined;
      this.hud.setTarget(prompt !== undefined, prompt && TEXTS[prompt]);
      return;
    }
    this.target = this.interactor.pick(this.camera.position, this.yaw, this.pitch, this.story.state.clues);
    const door = this.target?.door;
    const lamp = this.target?.lamp;
    const word = lamp ? (this.world.isLit(lamp) ? 'action.lampOff' : 'action.lampOn') : door ? (door.isOpen ? 'action.close' : 'action.open') : 'action.look';
    this.hud.setTarget(this.target !== undefined, this.target && TEXTS[word]);
  }

  private placeCamera(): void {
    // Vizsgálat közben a kamera áll, különben a tárgy elcsúszna előle.
    if (this.inspector.active) return;
    if (!this.started) { this.placeMenuCamera(); return; }
    const { position, eyeY, strides, speed } = this.player;
    this.camera.position.set(position.x, eyeY + (this.settings.headBob ? headBobOffset(strides, speed) : 0), position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    const { jolt } = this;
    // Aki a fejmozgást kikapcsolta, annak a kép sem rándul meg.
    if (jolt > 0 && this.settings.headBob) {
      this.camera.position.y -= KNOCK_JOLT.drop * jolt;
      this.camera.rotation.x += THREE.MathUtils.degToRad(KNOCK_JOLT.pitchDeg) * jolt * Math.sin(this.story.sequenceTime * KNOCK_JOLT.frequency);
    }
    if (this.prologue.seated) this.prologue.placeCamera(this.camera);
    const { closing } = this;
    if (closing) this.blendCamera(closing.camera, REFLECTION.camera, WINDOW_POSE, REFLECTION.verticalFovDeg);
    else this.blendCamera(this.align.blend, FAMILY_PHOTO_ALIGN.camera, PHOTO_POSE, FAMILY_PHOTO_ALIGN.verticalFovDeg);
    this.familyPhoto.update(this.align, this.camera);
    if (closing) this.inspector.hold(this.camera, closing.photoUp, closing.photoBeside);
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
    const next = THREE.MathUtils.lerp(this.fov, fov, t);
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

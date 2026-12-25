import * as THREE from 'three';
import { AudioEngine } from '../audio/AudioEngine';
import { SoundDirector } from '../audio/SoundDirector';
import { CAMERA, FAMILY_PHOTO_ALIGN, PHYSICS, PLAYER } from '../config';
import { Inspector, type Inspectable } from '../interact/Inspector';
import { Interactor, type Target } from '../interact/Interactor';
import { familyPhotoPose, PhotoAlign, type View } from '../interact/PhotoAlign';
import { createInspectMaterials } from '../interact/photoTextures';
import { verticalFov } from '../player/fov';
import { headBobOffset } from '../player/HeadBob';
import { type MoveInput, PlayerController } from '../player/PlayerController';
import { FamilyPhoto } from '../render/FamilyPhoto';
import { createPipeline, type Pipeline } from '../render/pipeline';
import { introDarkness, type SequenceEffect } from '../sequences/Sequencer';
import { clueLog } from '../story/ClueLog';
import { TEXTS } from '../story/chapter1/texts.hu';
import { initialStory } from '../story/StoryMachine';
import type { BeatId, StoryState } from '../story/types';
import { Blackout } from '../ui/Blackout';
import { Hud } from '../ui/Hud';
import { Notebook } from '../ui/Notebook';
import { Overlay, type StartMode } from '../ui/Overlay';
import { Subtitles } from '../ui/Subtitles';
import { Dust } from '../world/Dust';
import { createLighting } from '../world/Lighting';
import { roomAt } from '../world/rooms';
import { World } from '../world/World';
import { ZoneTracker } from '../world/zones';
import { MODELS } from './assetManifest';
import { Input } from './Input';
import { loadSave, type SaveV1, writeSave } from './Save';
import { StoryRunner } from './StoryRunner';

const LOOK_SPEED = 0.0022;
const MAX_PITCH = Math.PI / 2 - 0.02;
const PHOTO_POSE = familyPhotoPose();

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
  paused = true;
  frames = 0;
  yaw = THREE.MathUtils.degToRad(PLAYER.start.yawDeg);
  pitch = 0;
  private started = false;
  private readonly saved = loadSave();
  private readonly timer = new THREE.Timer();
  private readonly director = new SoundDirector(this.world, this.player, this.audio);
  private readonly dust = new Dust();
  private readonly subtitles = new Subtitles();
  private readonly blackout = new Blackout();
  private readonly overlay = new Overlay(this.saved !== null);
  private readonly hud = new Hud();
  private readonly interactor = new Interactor(this.world);
  private readonly zones = new ZoneTracker((zone, inside) => {
    if (zone !== 'behindHouse') this.story.send({ type: inside ? 'zone:enter' : 'zone:leave', zone });
    else if (inside) this.story.send({ type: 'clue:found', id: 'yardSnow' });
  });
  private readonly move: MoveInput = { forward: 0, right: 0, fast: false, crouch: false };
  private readonly view: View = { x: 0, z: 0, yaw: 0, pitch: 0 };
  private target: Target | undefined;
  /** A játékos függőleges látószöge, az ablak alakjából. */
  private fov = 60;

  constructor(canvas: HTMLCanvasElement) {
    createLighting(this.scene);
    this.scene.add(this.world.object, this.dust.object, this.audio.object, this.camera);
    this.player.teleport(PLAYER.start.x, PLAYER.start.z);
    this.camera.rotation.order = 'YXZ';
    this.pipeline = createPipeline(canvas, this.scene, this.inspector.scene, this.camera, 'medium');
    this.inspector.scene.add(this.familyPhoto.overlay);
    this.familyPhoto.capture(this.pipeline.renderer, this.scene, this.world);
    const wall = this.world.props.pictureFace;
    wall.map = this.familyPhoto.texture;
    wall.color.setRGB(...FAMILY_PHOTO_ALIGN.wallTint);
    this.resize();
    addEventListener('resize', () => this.resize());

    this.input = new Input(canvas);
    this.input.onLook = (dx, dy) => this.look(dx, dy);
    this.input.onWheel = (delta) => { if (this.inspector.active) this.inspector.zoom(delta); };
    this.input.onPress = (code) => this.press(code);
    // Ha az egérzár bármi okból megszűnik, a játék mindig megáll.
    this.input.onLockChange = (locked) => {
      this.paused = !locked;
      this.overlay.setVisible(!locked);
      this.hud.setVisible(locked && !this.notebook.isOpen && !this.handsFull);
      this.audio.setRunning(locked && !this.notebook.isOpen);
    };
    this.overlay.onStart = async (mode) => {
      void this.audio.start(); // a hang csak felhasználói kattintásból indulhat
      if (!this.started) this.begin(mode);
      if (!(await this.input.requestLock())) this.overlay.showRetry();
    };
    this.timer.connect(document);
    console.warn(`Helyettesítő dobozok a modellek helyén (betöltésük: M5): ${Object.values(MODELS).map((m) => m.file).join(', ')}`);
  }

  start(): void {
    this.pipeline.renderer.setAnimationLoop((time) => {
      this.timer.update(time);
      if (!this.paused) this.update(this.timer.getDelta());
      this.placeCamera();
      this.pipeline.composer.render(this.timer.getDelta());
      this.frames++;
    });
  }

  /** Egy képkockányi játékidő. Nyitott napló mellett áll az idő. */
  update(delta: number): void {
    if (this.notebook.isOpen) return;
    const dt = Math.min(delta, PHYSICS.maxFrameDelta);
    this.readMove();
    this.world.update(dt, this.player, this.move, this.yaw);
    this.zones.update(this.player.position.x, this.player.position.z);
    this.director.update();
    this.audio.update(dt, this.player.position.x, this.player.position.z);
    this.dust.update(dt);
    this.story.update(dt);
    this.subtitles.update(dt);
    if (this.inspector.update(dt)) this.story.send({ type: 'clue:found', id: 'photo' });

    this.updateAlign(dt);

    this.blackout.set(introDarkness(this.story.sequence, this.story.sequenceTime));
    this.placeCamera();
    this.aim();
  }

  /** Hibakereséshez: a megadott lépés elejére ugrik, a nyomok megtartásával. */
  skipTo(beat: BeatId): void {
    this.subtitles.clear();
    this.audio.reset();
    this.zones.reset();
    if (this.align.active) { this.align.cancel(); this.endAlign(); }
    this.story.start({ ...this.story.state, beat, beatSeconds: 0, armedSeconds: 0 });
  }

  private effect(id: SequenceEffect): void {
    this.director.effect(id);
    // A por csak annak látszik, aki a kamrában áll.
    if (id === 'dust' && roomAt(this.player.position.x, this.player.position.z) === 'pantry') this.dust.start();
  }

  private get inIntro(): boolean { return this.story.sequence === 'intro'; }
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
    this.syncTakeables();
    // Az első képkocka már a jelenet szerint sötét, nem villan be a kép.
    this.blackout.set(introDarkness(this.story.sequence, this.story.sequenceTime));
  }

  private restore(save: SaveV1): void {
    const p = save.player;
    this.player.teleport(p.x, p.z);
    this.yaw = p.yaw;
    this.pitch = p.pitch;
    this.world.restoreDoors(save.openDoors, this.player.position);
    this.director.sync();
  }

  private save(story: StoryState): void {
    const { x, y, z } = this.player.position;
    writeSave({
      version: 1, chapter: 1, story, player: { x, y, z, yaw: this.yaw, pitch: this.pitch },
      openDoors: this.world.openDoors(), savedAt: new Date().toISOString(),
    });
  }

  private look(dx: number, dy: number): void {
    if (this.notebook.isOpen || this.inIntro) return;
    if (this.inspector.active) {
      if (this.input.keys.has('Mouse0')) this.inspector.rotate(dx, dy);
      return;
    }
    if (this.align.cinematic) return;
    this.yaw -= dx * LOOK_SPEED;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * LOOK_SPEED, -MAX_PITCH, MAX_PITCH);
  }

  private press(code: string): void {
    if (this.inIntro) return;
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
    const door = this.target?.door;
    if (door) { if (!door.toggle()) this.director.locked(door); }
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
    const free = !this.inspector.active && !this.align.cinematic && !this.inIntro;
    move.forward = free ? input.axis('KeyS', 'KeyW') : 0;
    move.right = free ? input.axis('KeyA', 'KeyD') : 0;
    move.fast = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
    move.crouch = input.keys.has('KeyC');
  }

  private aim(): void {
    if (this.handsFull || this.inIntro) { this.target = undefined; return; }
    this.target = this.interactor.pick(this.camera.position, this.yaw, this.pitch, this.story.state.clues);
    const door = this.target?.door;
    const word = door ? (door.isOpen ? 'action.close' : 'action.open') : 'action.look';
    this.hud.setTarget(this.target !== undefined, this.target && TEXTS[word]);
  }

  private placeCamera(): void {
    // Vizsgálat közben a kamera áll, különben a tárgy elcsúszna előle.
    if (this.inspector.active) return;
    const { position, eyeY, distance, speed } = this.player;
    this.camera.position.set(position.x, eyeY + headBobOffset(distance, speed), position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.blendToPhoto(this.align.blend);
    this.familyPhoto.update(this.align, this.camera);
  }

  /** A játékos szemétől a fénykép nézőpontjáig viszi a kamerát, a látószöggel együtt. */
  private blendToPhoto(t: number): void {
    const { camera, fov } = this;
    const { camera: at, verticalFovDeg } = FAMILY_PHOTO_ALIGN;
    const next = THREE.MathUtils.lerp(fov, verticalFovDeg, t);
    if (camera.fov !== next) { camera.fov = next; camera.updateProjectionMatrix(); }
    if (t === 0) return;
    const { position, rotation } = camera;
    position.set(THREE.MathUtils.lerp(position.x, at.x, t), THREE.MathUtils.lerp(position.y, at.y, t), THREE.MathUtils.lerp(position.z, at.z, t));
    // A rövidebb irányba fordul, akárhányszor fordult már körbe a játékos.
    const turn = Math.atan2(Math.sin(PHOTO_POSE.yaw - rotation.y), Math.cos(PHOTO_POSE.yaw - rotation.y));
    rotation.set(THREE.MathUtils.lerp(rotation.x, PHOTO_POSE.pitch, t), rotation.y + turn * t, 0);
  }

  private resize(): void {
    this.fov = this.camera.fov = verticalFov(CAMERA.horizontalFovDeg, innerWidth / innerHeight);
    this.pipeline.setSize(innerWidth, innerHeight);
  }
}

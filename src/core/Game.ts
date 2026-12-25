import * as THREE from 'three';
import { CAMERA, PLAYER } from '../config';
import { verticalFov } from '../player/fov';
import { headBobOffset } from '../player/HeadBob';
import { type MoveInput, PlayerController } from '../player/PlayerController';
import { createPipeline, type Pipeline } from '../render/pipeline';
import { TEXTS } from '../story/chapter1/texts.hu';
import { Hud } from '../ui/Hud';
import { Overlay } from '../ui/Overlay';
import { createLighting } from '../world/Lighting';
import type { Door } from '../world/Door';
import { World } from '../world/World';
import { Input } from './Input';

const LOOK_SPEED = 0.0022;
const MAX_PITCH = Math.PI / 2 - 0.02;

export class Game {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, CAMERA.near, CAMERA.far);
  readonly pipeline: Pipeline;
  readonly input: Input;
  readonly world = new World();
  readonly player = new PlayerController(this.world.colliders);
  paused = true;
  frames = 0;
  yaw = THREE.MathUtils.degToRad(PLAYER.start.yawDeg);
  pitch = 0;
  private readonly timer = new THREE.Timer();
  private readonly overlay = new Overlay();
  private readonly hud = new Hud();
  private readonly move: MoveInput = { forward: 0, right: 0, fast: false, crouch: false };
  private aimed: Door | undefined;

  constructor(canvas: HTMLCanvasElement) {
    createLighting(this.scene);
    this.scene.add(this.world.object);
    this.player.teleport(PLAYER.start.x, PLAYER.start.z);
    this.camera.rotation.order = 'YXZ';
    this.pipeline = createPipeline(canvas, this.scene, this.camera, 'medium');
    this.resize();
    addEventListener('resize', () => this.resize());

    this.input = new Input(canvas);
    this.input.onLook = (dx, dy) => {
      this.yaw -= dx * LOOK_SPEED;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * LOOK_SPEED, -MAX_PITCH, MAX_PITCH);
    };
    // Ha az egérzár bármi okból megszűnik, a játék mindig megáll.
    this.input.onLockChange = (locked) => {
      this.paused = !locked;
      this.overlay.setVisible(!locked);
      this.hud.setVisible(locked);
    };
    this.input.onAction = () => this.aimed?.toggle();
    this.overlay.onStart = async () => {
      if (!(await this.input.requestLock())) this.overlay.showRetry();
    };
    this.timer.connect(document);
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

  private update(dt: number): void {
    const { input, move } = this;
    move.forward = input.axis('KeyS', 'KeyW');
    move.right = input.axis('KeyA', 'KeyD');
    move.fast = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
    move.crouch = input.keys.has('KeyC');
    this.world.update(dt, this.player, move, this.yaw);

    this.placeCamera();
    const door = this.world.doorAt(this.camera.position, this.yaw, this.pitch);
    this.aimed = door?.locked ? undefined : door;
    this.hud.setTarget(this.aimed !== undefined, this.aimed && TEXTS[this.aimed.isOpen ? 'action.close' : 'action.open']);
  }

  private placeCamera(): void {
    const { position, eyeY, distance, speed } = this.player;
    this.camera.position.set(position.x, eyeY + headBobOffset(distance, speed), position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  private resize(): void {
    this.camera.fov = verticalFov(CAMERA.horizontalFovDeg, innerWidth / innerHeight);
    this.pipeline.setSize(innerWidth, innerHeight);
  }
}

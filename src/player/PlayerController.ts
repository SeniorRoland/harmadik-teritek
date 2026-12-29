import { MathUtils, Vector3 } from 'three';
import { PHYSICS, PLAYER } from '../config';
import { headroom } from '../world/atticLayout';
import { cellarHeadroom } from '../world/cellarPlan';
import { floorHeight } from '../world/layout';
import { type CapsuleCollider, resolveAll } from './CapsuleCollider';

export interface MoveInput {
  /** −1…1, előre pozitív. */
  forward: number;
  /** −1…1, jobbra pozitív. */
  right: number;
  fast: boolean; crouch: boolean;
}

const DOWN = new Vector3(0, -1, 0);
const probe = new Vector3();
const before = new Vector3();

export class PlayerController {
  /** A láb helye. */
  readonly position = new Vector3();
  eyeY: number = PLAYER.eyeHeight;
  /** A megtett út lépésekben: futva hosszabb egy lépés. A hang, a fejmozgás és a lábnyom ezt követi. */
  strides = 0;
  readonly velocity = { x: 0, z: 0 };
  /** Bújik: a helyén marad, és semmi sem tolja el. */
  held = false;

  constructor(private readonly colliders: readonly CapsuleCollider[]) {}

  get speed(): number { return Math.hypot(this.velocity.x, this.velocity.z); }

  get strideLength(): number {
    const { walkSpeed, fastSpeed, strideLength, fastStrideLength } = PLAYER;
    return MathUtils.lerp(strideLength, fastStrideLength, MathUtils.clamp((this.speed - walkSpeed) / (fastSpeed - walkSpeed), 0, 1));
  }

  /** `y`: melyik szintre kerül. */
  teleport(x: number, z: number, y = 0): void {
    this.position.set(x, floorHeight(x, z, y), z);
    this.velocity.x = this.velocity.z = 0;
    this.eyeY = this.position.y + PLAYER.eyeHeight;
  }

  /** Egy képkocka, kis lépésekre bontva. */
  step(dt: number, input: MoveInput, yaw: number): void {
    const n = Math.ceil(dt / PHYSICS.maxStep);
    for (let i = 0; i < n; i++) this.substep(dt / n, input, yaw);
  }

  substep(h: number, input: MoveInput, yaw: number): void {
    if (this.held) return;
    this.accelerate(h, input, yaw);
    const p = this.position, pace = this.speed;
    before.copy(p);
    p.x += this.velocity.x * h;
    p.z += this.velocity.z * h;
    if (!resolveAll(this.colliders, p)) p.copy(before);
    this.snapToGround();
    // A falba ütköző sebességrész elvész, a fallal párhuzamos megmarad. Akit egy tárgy kitol magából, az ettől nem gyorsul fel.
    const dx = p.x - before.x, dz = p.z - before.z, keep = Math.min(1 / h, pace / Math.max(Math.hypot(dx, dz), Number.EPSILON));
    this.velocity.x = dx * keep;
    this.velocity.z = dz * keep;
    this.strides += (this.speed * h) / this.strideLength;

    const eye = p.y + Math.min(input.crouch ? PLAYER.crouchEyeHeight : PLAYER.eyeHeight, headroom(p.x, p.z, p.y), cellarHeadroom(p.x, p.z, p.y));
    this.eyeY = MathUtils.damp(this.eyeY, eye, 1 / PLAYER.eyeSmoothTime, h);
  }

  private accelerate(h: number, input: MoveInput, yaw: number): void {
    const length = Math.hypot(input.forward, input.right);
    let tx = 0, tz = 0;
    if (length > 0) {
      const speed = (input.fast && !input.crouch ? PLAYER.fastSpeed : PLAYER.walkSpeed) / Math.max(1, length);
      const sin = Math.sin(yaw), cos = Math.cos(yaw);
      tx = (-sin * input.forward + cos * input.right) * speed;
      tz = (-cos * input.forward - sin * input.right) * speed;
    }
    const dx = tx - this.velocity.x, dz = tz - this.velocity.z;
    const gap = Math.hypot(dx, dz);
    const change = (length > 0 ? PLAYER.acceleration : PLAYER.deceleration) * h;
    if (gap <= change) { this.velocity.x = tx; this.velocity.z = tz; } else {
      this.velocity.x += (dx / gap) * change;
      this.velocity.z += (dz / gap) * change;
    }
  }

  private snapToGround(): void {
    const reach = PLAYER.stepHeight + PHYSICS.skin;
    probe.copy(this.position);
    probe.y += reach;
    let nearest = Infinity;
    for (const c of this.colliders) nearest = Math.min(nearest, c.raycast(probe, DOWN, reach * 2));
    if (nearest !== Infinity) this.position.y = probe.y - nearest;
  }
}

import { BufferGeometry, Float32BufferAttribute, Points, PointsMaterial } from 'three';
import { DUST, HOUSE, ROOMS } from '../config';

const pantry = ROOMS.find((r) => r.id === 'pantry')!;
/** A por ennyire marad távol a falaktól, sodródással együtt. */
const MARGIN = 0.3;

/** A koppanás után a kamra mennyezetéről hulló por (SPEC 8.1). */
export class Dust {
  readonly object: Points<BufferGeometry, PointsMaterial>;
  private time = Infinity;
  private readonly speeds = new Float32Array(DUST.count);

  constructor() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(DUST.count * 3), 3));
    this.object = new Points(geometry, new PointsMaterial({
      color: 0xb9b2a4, size: DUST.size, transparent: true, opacity: 0.8, depthWrite: false,
    }));
    this.object.frustumCulled = false;
    this.object.visible = false;
  }

  start(): void {
    const p = this.object.geometry.getAttribute('position');
    for (let i = 0; i < DUST.count; i++) {
      p.setXYZ(
        i, pantry.x0 + MARGIN + Math.random() * (pantry.x1 - pantry.x0 - MARGIN * 2),
        HOUSE.ceiling - Math.random() * 0.25,
        pantry.z0 + MARGIN + Math.random() * (pantry.z1 - pantry.z0 - MARGIN * 2),
      );
      this.speeds[i] = DUST.fallSpeed * (0.7 + Math.random() * 0.6);
    }
    p.needsUpdate = true;
    this.time = 0;
    this.object.visible = true;
  }

  update(dt: number): void {
    if (!this.object.visible) return;
    this.time += dt;
    if (this.time >= DUST.duration) { this.object.visible = false; return; }
    const p = this.object.geometry.getAttribute('position');
    for (let i = 0; i < DUST.count; i++) {
      p.setY(i, Math.max(0, p.getY(i) - this.speeds[i]! * dt));
      p.setX(i, p.getX(i) + Math.sin(this.time * 2 + i) * DUST.drift * dt);
    }
    p.needsUpdate = true;
    this.object.material.opacity = 0.8 * Math.min(1, DUST.duration - this.time);
  }
}

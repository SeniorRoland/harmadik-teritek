import { AdditiveBlending, CanvasTexture, CylinderGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PointLight, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CARBIDE_LAMP as L } from '../../config';

/** Kerek fényudvar: a messziről nézett lámpa a ködben. */
export function createHalo(color: number, size: number): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!, g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [stop, level] of [[0, 1], [0.05, 0.75], [0.16, 0.22], [0.45, 0.05], [1, 0]] as const) g.addColorStop(stop, `rgba(255,255,255,${level})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const halo = new Sprite(new SpriteMaterial({ map: new CanvasTexture(canvas), color, blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  halo.scale.setScalar(size);
  return halo;
}

/** Régi bányász karbidlámpa. Az origója a kampó teteje, ott fogja a kéz; a lángja +Z felé néz. */
export class CarbideLamp {
  readonly object = new Group();
  readonly light = new PointLight(L.color, 0, L.distance, 2);
  readonly metal = new MeshStandardMaterial({ color: 0x6d5230, metalness: 0.75, roughness: 0.42 });
  private readonly flame: Mesh<SphereGeometry, MeshBasicMaterial>;
  private readonly halo = createHalo(L.color, L.halo);
  /** A fényudvar erőssége, 0..1. */
  glare = 0;
  private time = 0;
  private level = 0;
  /** 0: elaludt, 1: ég. Lágyan követi. */
  burning = 1;
  steady = false;

  constructor() {
    this.object.name = 'carbideLamp';
    const p = (x: number, y: number) => new Vector2(x, y);
    const tank = new LatheGeometry([p(0, -0.262), p(0.036, -0.262), p(0.04, -0.258), p(0.04, -0.2), p(0.043, -0.197), p(0.043, -0.187), p(0.04, -0.184), p(0.04, -0.142), p(0.034, -0.13), p(0.014, -0.122), p(0.012, -0.112), p(0, -0.112)], 28);
    const dish = new LatheGeometry([p(0.007, 0), p(0.02, 0.003), p(0.036, 0.013), p(0.0365, 0.0145), p(0.02, 0.0045), p(0.007, 0.0015)], 28).rotateX(Math.PI / 2).translate(0, -0.162, 0.043);
    const nozzle = new CylinderGeometry(0.003, 0.004, 0.02, 10).rotateX(Math.PI / 2).translate(0, -0.162, 0.05);
    const bail = new TorusGeometry(0.046, 0.0024, 8, 28, Math.PI).translate(0, -0.142, 0).scale(1, 1, 1);
    const stem = new CylinderGeometry(0.0024, 0.0024, 0.07, 8).translate(0, -0.063, 0);
    const hook = new TorusGeometry(0.017, 0.0028, 8, 20, Math.PI * 1.4).rotateZ(-0.6).translate(0, -0.014, 0);
    const parts = [tank, dish, nozzle, bail, stem, hook], body = new Mesh(mergeGeometries(parts), this.metal);
    for (const g of parts) g.dispose();
    body.castShadow = body.receiveShadow = true;
    this.flame = new Mesh(new SphereGeometry(1, 12, 10).translate(0, 0, 0.8), new MeshBasicMaterial({ color: L.color, toneMapped: false }));
    this.flame.position.set(0, -0.162, 0.058);
    this.light.position.set(0, -0.15, 0.13);
    this.halo.position.set(0, -0.162, 0.1);
    this.object.add(body, this.flame, this.light, this.halo);
  }

  update(dt: number): void {
    this.time += dt;
    this.level += (this.burning - this.level) * Math.min(1, dt * L.fade);
    const t = this.time, flicker = this.steady ? 1 : 1 + L.flicker * (Math.sin(t * 11.3) * 0.5 + Math.sin(t * 17.9 + 1) * 0.3 + Math.sin(t * 5.1) * 0.4);
    this.light.intensity = L.intensity * this.level * flicker;
    this.flame.visible = this.level > 0.02;
    this.flame.scale.set(0.0042, 0.0042, 0.013 * this.level * flicker);
    this.halo.visible = this.glare > 0 && this.level > 0.02;
    this.halo.material.opacity = this.glare * this.level * flicker;
    this.flame.material.color.set(L.color).multiplyScalar(L.glow * this.level);
  }

  dispose(): void {
    this.object.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); });
    this.metal.dispose();
    this.flame.material.dispose();
    this.halo.material.map?.dispose();
    this.halo.material.dispose();
    this.light.dispose();
  }
}

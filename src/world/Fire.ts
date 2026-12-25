import {
  AdditiveBlending, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, PointLight, ShaderMaterial,
} from 'three';
import { FIRE, HOUSE, LIGHTS, PLACEMENTS, WINDOW_MODEL, WINDOWS } from '../config';
import { MODELS } from '../core/assetManifest';
import { NOISE_GLSL } from './noise';

const FIREPLACE_DEPTH = MODELS.fireplace.size[2];

/** A tűz fényének szorzója, 1 ± FIRE.flicker. Minden összetevője 3 Hz alatt van, a fényérzékenyek miatt (SPEC 12). */
export const flicker = (t: number): number =>
  1 + FIRE.flicker * (0.5 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1) + 0.3 * Math.sin(t * 17.7 + 2) + 0.2 * Math.sin(t * 13.3));

/** A fény a tűztér előtt áll, különben a kandalló eltakarná. */
export const firePosition = (): { x: number; z: number } => ({
  x: PLACEMENTS.fireplace.x + FIREPLACE_DEPTH / 2 + LIGHTS.fire.forward, z: PLACEMENTS.fireplace.z,
});

/** Lángok a kandallóban, a fényükkel. */
export class Fire {
  readonly object = new Group();
  readonly light = new PointLight(LIGHTS.fire.color, LIGHTS.fire.intensity, LIGHTS.fire.distance);
  private readonly material: ShaderMaterial;
  private readonly reflection: ShaderMaterial;
  /** Csökkentett villódzás: állandó fény, lassú lángok. */
  steady = false;
  private time = 0;
  private glow = 0;

  constructor() {
    const { x, z } = PLACEMENTS.fireplace;
    this.object.name = 'fire';
    this.light.position.set(firePosition().x, LIGHTS.fire.height, z);
    this.light.castShadow = true;
    this.light.shadow.bias = -0.001;
    this.light.shadow.normalBias = 0.02;
    this.light.shadow.camera.near = 0.2;
    this.material = new ShaderMaterial({
      uniforms: { time: { value: 0 }, brightness: { value: FIRE.brightness }, seed: { value: 0 } },
      vertexShader: 'varying vec2 vUv; varying float vSeed; void main() { vUv = uv; vSeed = position.x * 7.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform float time, brightness;
        varying vec2 vUv;
        varying float vSeed;
        ${NOISE_GLSL}
        void main() {
          float up = vUv.y;
          float side = abs(vUv.x - 0.5) * 2.0;
          vec2 p = vec2(vUv.x * 3.5 + vSeed, up * 2.2 - time * 1.7);
          float n = fbm(p) + 0.35 * fbm(p * 2.3 + 4.0);
          float tongues = 0.55 + 0.45 * fbm(vec2(vUv.x * 5.0 + vSeed, time * 0.6));
          float shape = 1.0 - smoothstep(0.35, 1.0, side) - up / tongues * 0.95;
          float heat = clamp(shape + (n - 0.62) * 1.25, 0.0, 1.0);
          vec3 color = mix(vec3(0.75, 0.07, 0.01), vec3(1.0, 0.42, 0.06), smoothstep(0.05, 0.4, heat));
          color = mix(color, vec3(1.0, 0.85, 0.45), smoothstep(0.4, 0.95, heat));
          gl_FragColor = vec4(color * brightness * smoothstep(0.02, 0.35, heat), 1.0);
        }`,
      transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
    });
    const soot = new Mesh(new PlaneGeometry(FIRE.soot.width, FIRE.soot.height), new MeshStandardMaterial({ color: FIRE.soot.color, roughness: 1 }));
    soot.rotation.y = Math.PI / 2;
    soot.position.set(x + FIREPLACE_DEPTH / 2 - FIRE.forward - FIRE.depth / 2 - 0.01, FIRE.base + FIRE.soot.height / 2, z);
    this.object.add(soot);
    // Álló lapok egymás mögött, a szoba felé nézve.
    for (let i = 0; i < FIRE.layers; i++) {
      const w = FIRE.width * (1 - i * 0.12);
      const flame = new Mesh(new PlaneGeometry(w, FIRE.height * (1 - i * 0.15)).translate(i * 0.31, 0, 0), this.material);
      flame.geometry.translate(-i * 0.31, FIRE.height * (1 - i * 0.15) / 2, 0);
      flame.rotation.y = Math.PI / 2;
      flame.position.set(x + FIREPLACE_DEPTH / 2 - FIRE.forward - FIRE.depth / 2 + (i * FIRE.depth) / FIRE.layers, FIRE.base, z + (i - 1) * 0.05);
      this.object.add(flame);
    }
    this.reflection = new ShaderMaterial({
      uniforms: { color: { value: new Color(LIGHTS.fire.color) }, opacity: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform vec3 color; uniform float opacity; varying vec2 vUv;
        void main() { float d = length((vUv - 0.5) * vec2(2.0, 2.4)); gl_FragColor = vec4(color * opacity * pow(max(0.0, 1.0 - d), 2.0), 1.0); }`,
      transparent: true, blending: AdditiveBlending, depthWrite: false,
    });
    const w = WINDOWS.find((o) => o.id === 'living')!, r = FIRE.reflection;
    const glass = new Mesh(new PlaneGeometry(r.size, r.size), this.reflection);
    glass.position.set(w.x - r.offset, r.height, HOUSE.depth - HOUSE.outerWall / 2 + WINDOW_MODEL.inset - 0.005);
    glass.rotation.y = Math.PI;
    this.object.add(this.light, glass);
  }

  get reflectionOpacity(): number { return this.reflection.uniforms['opacity']!.value as number; }

  /** `reflecting`: az utójátékban az ablak is felfénylik. `flare`: a fellobbanás szorzója. */
  update(dt: number, reflecting: boolean, flare = 1): void {
    this.time += this.steady ? dt * FIRE.calmSpeed : dt;
    const f = this.steady ? 1 : flicker(this.time);
    this.light.intensity = LIGHTS.fire.intensity * f * flare;
    this.material.uniforms['brightness']!.value = FIRE.brightness * flare;
    this.material.uniforms['time']!.value = this.time;
    this.glow = Math.min(1, Math.max(0, this.glow + (reflecting ? dt : -dt) / FIRE.reflection.fadeTime));
    this.reflection.uniforms['opacity']!.value = FIRE.reflection.opacity * this.glow * f;
  }
}

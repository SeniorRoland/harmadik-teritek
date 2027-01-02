import {
  AdditiveBlending, BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, PlaneGeometry, PointLight,
  Points, ShaderMaterial, SphereGeometry, type IUniform,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLAZE, FIRE, HOUSE, LIGHTS, PLACEMENTS, WINDOW_MODEL, WINDOWS } from '../config';
import { MODELS } from '../core/assetManifest';
import { AIR_NOISE_GLSL } from '../render/atmosphere';
import { BLAZE_AIR_GLSL, blazeValues } from '../render/blaze';
import { seeded } from './random';

const FIREPLACE_DEPTH = MODELS.fireplace.size[2];

/** A tűz fényének szorzója, 1 ± FIRE.flicker. Minden összetevője 3 Hz alatt van, a fényérzékenyek miatt (SPEC 12). */
export const flicker = (t: number): number =>
  1 + FIRE.flicker * (0.5 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1) + 0.3 * Math.sin(t * 17.7 + 2) + 0.2 * Math.sin(t * 13.3));

/** A fény a tűztér előtt áll, különben a kandalló eltakarná. */
export const firePosition = (): { x: number; z: number } => ({
  x: PLACEMENTS.fireplace.x + FIREPLACE_DEPTH / 2 + LIGHTS.fire.forward, z: PLACEMENTS.fireplace.z,
});

export type FireUniforms = Record<'time' | 'brightness', IUniform<number>>;

const NOISE3_GLSL = /* glsl */ `
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`;

/** A láng színe a füstön át: a füst a maga derengését is rárakja. Kell hozzá a `blaze` érték. */
export const SMOKY_GLSL = `${AIR_NOISE_GLSL}\n${BLAZE_AIR_GLSL}\nvec4 smoky(vec4 flame, vec3 world) { vec4 air = blazeAir(world, -vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z)); return vec4(flame.rgb * air.a + air.rgb * flame.a, flame.a); }`;
export const smokyUniform = () => ({ blaze: { value: blazeValues } });

/** Térbeli láng: a sugár végiglépked a tűztér dobozán, így minden irányból más nyelveket mutat. Az égő házban nagyobb, és a füstön át látszik. */
export function createFlames(uniforms: FireUniforms, { width: w, height: h, depth: d }: { width: number; height: number; depth: number } = FIRE, smoke = false): Mesh {
  const detail = (h / FIRE.height) ** 0.55;
  const mesh = new Mesh(new BoxGeometry(d, h, w).translate(0, h / 2, 0), new ShaderMaterial({
    uniforms: { ...uniforms, ...(smoke ? smokyUniform() : {}) },
    vertexShader: 'varying vec3 vLocal, vEye, vWorld; void main() { vLocal = position; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float time, brightness;
      varying vec3 vLocal, vEye, vWorld;
      ${NOISE3_GLSL}
      ${smoke ? SMOKY_GLSL : ''}
      const vec3 SIZE = vec3(${d.toFixed(3)}, ${h.toFixed(3)}, ${w.toFixed(3)});
      // Hőség egy ponton: q.y a magasság 0..1, a másik kettő −1..1.
      float heatAt(vec3 q) {
        float up = q.y;
        vec2 sway = vec2(noise3(vec3(q.x, up * 2.2 - time * 1.5, q.z * 1.6 + 9.0)), noise3(vec3(q.x + 5.0, up * 2.6 - time * 1.7, q.z * 1.8))) - 0.5;
        q.xz += sway * vec2(0.5, 0.75) * (0.15 + up);
        // Külön nyelvek, lassan változó magassággal.
        float tall = 0.42 + 0.95 * noise3(vec3(q.z * 2.6, time * 0.75, q.x)) * (1.0 - 0.45 * q.z * q.z);
        vec3 r = vec3(q.x * 2.2, up * 3.6 - time * 2.5, q.z * 4.2) * ${detail.toFixed(3)};
        float n = noise3(r) * 0.6 + noise3(r * 2.1 + 3.0) * 0.27 + noise3(r * 4.3) * 0.13;
        float body = 1.0 - length(vec2(q.x * 0.75, q.z * 0.98)) * (0.75 + 0.35 * up) - up / tall * 0.8;
        return clamp(body * 1.5 + (n - 0.56) * 1.9, 0.0, 1.0) * smoothstep(0.0, 0.08, up);
      }
      void main() {
        vec3 dir = normalize(vLocal - vEye);
        vec3 inv = 1.0 / dir, lo = (vec3(-SIZE.x, 0.0, -SIZE.z) * vec3(0.5, 1.0, 0.5) - vLocal) * inv, hi = (SIZE * vec3(0.5, 1.0, 0.5) - vLocal) * inv;
        vec3 last = max(lo, hi);
        float far = min(last.x, min(last.y, last.z)), stride = far / 16.0;
        float at = stride * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 color = vec3(0.0);
        float through = 1.0;
        for (int i = 0; i < 16; i++, at += stride) {
          vec3 p = vLocal + dir * at, q = vec3(p.x / SIZE.x * 2.0, p.y / SIZE.y, p.z / SIZE.z * 2.0);
          float heat = heatAt(q);
          if (heat <= 0.01) continue;
          vec3 c = mix(vec3(0.5, 0.055, 0.0), vec3(1.25, ${smoke ? '0.29' : '0.36'}, 0.0), smoothstep(0.02, 0.4, heat));
          c = mix(c, vec3(2.3, ${smoke ? '0.92, 0.05' : '1.2, 0.12'}), smoothstep(${smoke ? '0.5, 1.0' : '0.4, 0.95'}, heat));
          // A tövénél, a fa fölött kékes és átlátszóbb.
          c = mix(vec3(0.22, 0.05, 0.02), c, smoothstep(0.02, 0.16, q.y));
          float take = 1.0 - exp(-heat * stride * ${((smoke ? 5.5 : 9.5) / h).toFixed(3)});
          color += c * take * through;
          through *= 1.0 - take * 0.85;
        }
        gl_FragColor = vec4(color * brightness, (1.0 - through) * 0.85);
        ${smoke ? 'gl_FragColor = smoky(gl_FragColor, vWorld);' : ''}
      }`,
    transparent: true, premultipliedAlpha: true, depthWrite: false,
  }));
  mesh.name = 'flames';
  mesh.renderOrder = 1;
  return mesh;
}

/** Elszenesedett hasábok a parázságyon; a repedéseik lassan lüktetve izzanak. */
function createLogs(uniforms: FireUniforms): Mesh {
  const parts: BufferGeometry[] = [];
  const add = (g: BufferGeometry, heat: number) => {
    g.setAttribute('heat', new Float32BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(heat), 1));
    parts.push(g);
  };
  for (const l of FIRE.logs) {
    const g = new CylinderGeometry(l.radius * 0.9, l.radius, l.length, 18, 14), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const k = 1 + 0.09 * Math.sin(p.getY(i) * 37 + l.radius * 900) + 0.07 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 5 + p.getY(i) * 9);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    add(g.rotateX(Math.PI / 2 + l.tilt).rotateY(l.turn).translate(l.x, l.y, l.z), 0.35);
  }
  const e = FIRE.embers, bed = new SphereGeometry(0.5, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), p = bed.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (0.8 + 0.5 * Math.sin(p.getX(i) * 47) * Math.sin(p.getZ(i) * 71)));
  bed.scale(e.depth, e.height * 2, e.width).computeVertexNormals();
  add(bed, 1);
  const mesh = new Mesh(mergeGeometries(parts), new ShaderMaterial({
    uniforms,
    vertexShader: 'attribute float heat; varying float vHeat; varying vec3 vP, vN; void main() { vHeat = heat; vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float time, brightness; varying float vHeat; varying vec3 vP, vN;
      ${NOISE3_GLSL}
      void main() {
        // Kockásan repedezett szén: a repedésekben izzik, a lapokon hamu.
        vec3 g = vP * vec3(70.0, 70.0, 42.0);
        g += 1.6 * vec3(noise3(vP * 60.0), noise3(vP * 60.0 + 7.0), noise3(vP * 60.0 + 13.0));
        vec3 c = abs(fract(g) - 0.5);
        float crack = smoothstep(0.36, 0.5, max(c.x, max(c.y, c.z)));
        float breath = 0.55 + 0.45 * noise3(vec3(vP.z * 9.0, vP.x * 9.0, time * 0.45));
        float hot = noise3(vP * 24.0 + vec3(0.0, time * 0.06, 0.0));
        float under = 0.55 - 0.45 * vN.y;
        float ember = mix(crack * smoothstep(0.5, 0.95, hot + 0.35 * under), smoothstep(0.4, 0.95, hot * 0.75 + crack * 0.35), vHeat) * breath;
        float ash = smoothstep(0.55, 0.8, noise3(vP * 95.0)) * max(vN.y, 0.0);
        vec3 surface = mix(vec3(0.012, 0.009, 0.008), vec3(0.12, 0.10, 0.09), ash * 0.7) * (0.5 + brightness);
        // A lángok felülről megvilágítják a hasábot.
        surface += vec3(0.10, 0.032, 0.008) * brightness * (0.4 + 0.6 * max(vN.y, 0.0)) * (0.6 + 0.4 * breath);
        gl_FragColor = vec4(surface + mix(vec3(0.6, 0.05, 0.0), vec3(2.0, 0.55, 0.02), ember) * ember * (0.6 + 0.4 * brightness), 1.0);
      }`,
  }));
  mesh.name = 'logs';
  return mesh;
}

/** Felszálló, kihunyó szikrák. */
function createSparks(uniforms: FireUniforms): Points {
  const { count, size, rise, spread, life } = FIRE.sparks, rnd = seeded(1994);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(Array.from({ length: count }, () => [(rnd() - 0.5) * FIRE.depth * 0.6, 0.06 + rnd() * 0.08, (rnd() - 0.5) * 2 * spread]).flat(), 3));
  g.setAttribute('seed', new Float32BufferAttribute(Array.from({ length: count }, rnd), 1));
  const points = new Points(g, new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute float seed; uniform float time; varying float vLife;
      void main() {
        // Minden szikra a saját ütemében indul, és nem mindig: így szórványos marad.
        float beat = time / (${life.toFixed(2)} * (0.7 + seed)) + seed * 31.0, t = fract(beat);
        float alive = step(0.62, fract(sin(floor(beat) * 12.9 + seed * 78.2) * 43758.5));
        vec3 p = position;
        p.y += t * (0.6 + 0.4 * seed) * ${rise.toFixed(2)};
        p.z += 0.05 * sin(t * 9.0 + seed * 40.0) * t + (seed - 0.5) * 0.12 * t;
        p.x += 0.03 * sin(t * 7.0 + seed * 20.0) * t;
        vLife = alive * (1.0 - t * t);
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(${size.toFixed(4)} * 900.0 / max(0.1, -view.z), 1.5, 7.0);
      }`,
    fragmentShader: 'varying float vLife; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(4.0, 1.3, 0.25) * vLife * max(0.0, 1.0 - d), 1.0); }',
    transparent: true, blending: AdditiveBlending, depthWrite: false,
  }));
  points.name = 'sparks';
  points.renderOrder = 2;
  points.frustumCulled = false;
  return points;
}

/** Lángok a kandallóban, a fényükkel. */
export class Fire {
  readonly object = new Group();
  readonly light = new PointLight(LIGHTS.fire.color, LIGHTS.fire.intensity, LIGHTS.fire.distance);
  private readonly uniforms: FireUniforms = { time: { value: 0 }, brightness: { value: FIRE.brightness } };
  private readonly reflection: ShaderMaterial;
  /** A fény ereje; az égő házban a nappali közepén, nagyobb tűzé. */
  private strength: number = LIGHTS.fire.intensity;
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
    const soot = new Mesh(new PlaneGeometry(FIRE.soot.width, FIRE.soot.height), new MeshStandardMaterial({ color: FIRE.soot.color, roughness: 1 }));
    soot.rotation.y = Math.PI / 2;
    soot.position.set(x + FIREPLACE_DEPTH / 2 - FIRE.forward - FIRE.depth - 0.01, FIRE.base + FIRE.soot.height / 2, z);
    this.object.add(soot);
    const center = x + FIREPLACE_DEPTH / 2 - FIRE.forward - FIRE.depth / 2 + 0.01;
    for (const part of [createLogs(this.uniforms), createFlames(this.uniforms), createSparks(this.uniforms)]) {
      part.position.set(center, FIRE.base, z);
      this.object.add(part);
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

  /** Ég a ház: a kandalló árnyékos fénye a nappali tüzéé lesz, így nem kell új fényforrás. */
  setBlaze(on: boolean): void {
    const { x, y, z, intensity } = BLAZE.lamp;
    this.strength = on ? intensity : LIGHTS.fire.intensity;
    if (on) this.light.position.set(x, y, z); else this.light.position.set(firePosition().x, LIGHTS.fire.height, PLACEMENTS.fireplace.z);
  }

  get reflectionOpacity(): number { return this.reflection.uniforms['opacity']!.value as number; }

  /** `reflecting`: az utójátékban az ablak is felfénylik. `flare`: a fellobbanás szorzója. */
  update(dt: number, reflecting: boolean, flare = 1): void {
    this.time += this.steady ? dt * FIRE.calmSpeed : dt;
    const f = this.steady ? 1 : flicker(this.time);
    this.light.intensity = this.strength * f * flare;
    this.uniforms.brightness.value = FIRE.brightness * flare;
    this.uniforms.time.value = this.time;
    this.glow = Math.min(1, Math.max(0, this.glow + (reflecting ? dt : -dt) / FIRE.reflection.fadeTime));
    this.reflection.uniforms['opacity']!.value = FIRE.reflection.opacity * this.glow * f;
  }
}

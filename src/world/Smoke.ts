import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { SMOKE } from '../config';
import { OUTDOOR_FADE_GLSL } from '../render/atmosphere';
import { roofParts } from './Exterior';
import { NOISE_GLSL } from './noise';

const chimneyTop = () => {
  const { chimney: c } = roofParts();
  return { x: (c.x0 + c.x1) / 2, y: c.y1, z: (c.z0 + c.z1) / 2 };
};

/** A kémény füstje: a néző felé forduló, zajjal mozgatott lap, amelyet a szél oldalra visz. */
export class Smoke {
  readonly object: Mesh<PlaneGeometry, ShaderMaterial>;

  /** Hely nélkül a nagyapa kéményén. `phase`: hogy a szomszédok füstje ne egyszerre mozogjon. */
  constructor(at = chimneyTop(), scale = 1, phase = 0) {
    const { opacity, color } = SMOKE, width = SMOKE.width * scale, height = SMOKE.height * scale, lean = SMOKE.lean * scale;
    this.object = new Mesh(new PlaneGeometry(width, height, 1, 12).translate(0, height / 2, 0), new ShaderMaterial({
      uniforms: { time: { value: phase }, opacity: { value: opacity }, color: { value: [...color] } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorld;
        void main() {
          vUv = uv;
          vec3 base = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - base));
          vec3 p = base + side * position.x + vec3(${lean.toFixed(2)} * pow(uv.y, 1.5), position.y, 0.0);
          vWorld = p;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float time, opacity;
        uniform vec3 color;
        varying vec2 vUv;
        varying vec3 vWorld;
        ${NOISE_GLSL}
        ${OUTDOOR_FADE_GLSL}
        void main() {
          float y = vUv.y;
          float sway = (fbm(vec2(y * 2.2 - time * 0.22, 3.0)) - 0.5) * y * 0.55;
          float spread = mix(0.11, 0.44, pow(y, 0.7));
          float side = abs(vUv.x - 0.5 + sway) / spread;
          float n = fbm(vec2((vUv.x + sway) * 5.0, y * 6.0 - time * 0.4));
          float a = (1.0 - smoothstep(0.35, 1.0, side)) * smoothstep(0.0, 0.03, y) * pow(1.0 - y, 1.3);
          gl_FragColor = vec4(color * (0.7 + 0.6 * n), a * smoothstep(0.22, 0.7, n) * opacity * outdoorFade(vWorld));
        }`,
      transparent: true, depthWrite: false, side: DoubleSide,
    }));
    this.object.name = 'smoke';
    this.object.position.set(at.x, at.y + SMOKE.lift, at.z);
    this.object.frustumCulled = false;
  }

  update(dt: number): void { this.object.material.uniforms['time']!.value += dt; }
}

import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { SMOKE } from '../config';
import { roofParts } from './Exterior';
import { NOISE_GLSL } from './noise';

/** A kémény füstje: a néző felé forduló, zajjal mozgatott lap, amelyet a szél oldalra visz. */
export class Smoke {
  readonly object: Mesh<PlaneGeometry, ShaderMaterial>;

  constructor() {
    const { width, height, lean, opacity, color } = SMOKE, { chimney: c } = roofParts();
    this.object = new Mesh(new PlaneGeometry(width, height, 1, 12).translate(0, height / 2, 0), new ShaderMaterial({
      uniforms: { time: { value: 0 }, opacity: { value: opacity }, color: { value: [...color] } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 base = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - base));
          vec3 p = base + side * position.x + vec3(${lean.toFixed(2)} * pow(uv.y, 1.5), position.y, 0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float time, opacity;
        uniform vec3 color;
        varying vec2 vUv;
        ${NOISE_GLSL}
        void main() {
          float y = vUv.y;
          float sway = (fbm(vec2(y * 2.2 - time * 0.22, 3.0)) - 0.5) * y * 0.55;
          float spread = mix(0.11, 0.44, pow(y, 0.7));
          float side = abs(vUv.x - 0.5 + sway) / spread;
          float n = fbm(vec2((vUv.x + sway) * 5.0, y * 6.0 - time * 0.4));
          float a = (1.0 - smoothstep(0.35, 1.0, side)) * smoothstep(0.0, 0.03, y) * pow(1.0 - y, 1.3);
          gl_FragColor = vec4(color * (0.7 + 0.6 * n), a * smoothstep(0.22, 0.7, n) * opacity);
        }`,
      transparent: true, depthWrite: false, side: DoubleSide,
    }));
    this.object.name = 'smoke';
    this.object.position.set((c.x0 + c.x1) / 2, c.y1 + SMOKE.lift, (c.z0 + c.z1) / 2);
    this.object.frustumCulled = false;
  }

  update(dt: number): void { this.object.material.uniforms['time']!.value += dt; }
}

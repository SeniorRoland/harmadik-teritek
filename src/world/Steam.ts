import { DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial } from 'three';
import { STEAM } from '../config';
import { NOISE_GLSL } from './noise';
import { propBoxes } from './propLayout';

/** Gőz a tányérok fölött: tányéronként három áttetsző, zajjal mozgatott lap. */
export class Steam {
  readonly object: InstancedMesh<PlaneGeometry, ShaderMaterial>;

  constructor() {
    const plates = propBoxes().filter((p) => p.model === 'plate');
    const count = plates.length * STEAM.layers;
    const geometry = new PlaneGeometry(STEAM.width, STEAM.height).translate(0, STEAM.height / 2, 0);
    geometry.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => i * 3.7), 1));
    this.object = new InstancedMesh(geometry, new ShaderMaterial({
      uniforms: { time: { value: 0 }, opacity: { value: STEAM.opacity } },
      vertexShader: 'attribute float seed; varying vec2 vUv; varying float vSeed; void main() { vUv = uv; vSeed = seed; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform float time, opacity;
        varying vec2 vUv;
        varying float vSeed;
        ${NOISE_GLSL}
        void main() {
          float sway = (fbm(vec2(vUv.y * 2.0 - time * 0.35, vSeed)) - 0.5) * vUv.y * 1.1;
          float side = abs(vUv.x - 0.5 + sway) * 2.0;
          float n = fbm(vec2(vUv.x * 3.0 + vSeed, vUv.y * 2.5 - time * 0.45));
          float a = (1.0 - smoothstep(0.1, 0.75, side)) * smoothstep(0.0, 0.15, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
          gl_FragColor = vec4(vec3(0.55, 0.46, 0.38), a * smoothstep(0.3, 0.75, n) * opacity);
        }`,
      transparent: true, depthWrite: false, side: DoubleSide,
    }), count);
    this.object.name = 'steam';
    const m = new Matrix4();
    plates.forEach(({ box: b }, i) => {
      for (let k = 0; k < STEAM.layers; k++) {
        m.makeRotationY((k * Math.PI) / STEAM.layers).setPosition((b.x0 + b.x1) / 2, b.y1, (b.z0 + b.z1) / 2);
        this.object.setMatrixAt(i * STEAM.layers + k, m);
      }
    });
    this.object.frustumCulled = false;
  }

  update(dt: number): void { this.object.material.uniforms['time']!.value += dt; }
}

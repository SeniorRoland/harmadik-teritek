import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector3 } from 'three';
import { HOUSE, ROOF, SNOWFALL } from '../config';

/** Hóesés a kamera körüli dobozban. A mozgást a videókártya számolja, a házban nem látszik. */
export class Snowfall {
  readonly object: Points<BufferGeometry, ShaderMaterial>;

  constructor() {
    const { count, box, speed, drift, size, opacity } = SNOWFALL;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(Float32Array.from({ length: count * 3 }, () => Math.random() * box), 3));
    geometry.setAttribute('seed', new Float32BufferAttribute(Float32Array.from({ length: count }, () => Math.random()), 1));
    const o = HOUSE.outerWall / 2;
    this.object = new Points(geometry, new ShaderMaterial({
      uniforms: {
        time: { value: 0 }, eye: { value: new Vector3() }, height: { value: 1 },
        houseMin: { value: new Vector3(-o, 0, -o) }, houseMax: { value: new Vector3(HOUSE.width + o, HOUSE.ceiling + ROOF.rise, HOUSE.depth + o) },
      },
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float time, height;
        uniform vec3 eye, houseMin, houseMax;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.y -= time * ${speed.toFixed(3)} * (0.7 + 0.6 * seed);
          p.x += time * ${(speed * 0.35).toFixed(3)} + sin(time * (0.6 + seed) + seed * 40.0) * ${drift.toFixed(3)};
          p.z += cos(time * (0.5 + seed) + seed * 70.0) * ${drift.toFixed(3)};
          vec3 world = eye + mod(p - eye, ${box.toFixed(1)}) - ${(box / 2).toFixed(1)};
          bool inside = all(greaterThan(world, houseMin)) && all(lessThan(world, houseMax));
          vec4 view = viewMatrix * vec4(world, 1.0);
          float far = length(view.xyz);
          vAlpha = (inside || world.y < 0.0) ? 0.0 : (1.0 - smoothstep(${(box * 0.3).toFixed(1)}, ${(box / 2).toFixed(1)}, far)) * smoothstep(0.3, 1.2, far);
          gl_Position = vAlpha > 0.0 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = max(1.5, ${size.toFixed(3)} * (0.6 + 0.8 * seed) * height * projectionMatrix[1][1] / max(0.1, -view.z));
        }`,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vec3(0.17, 0.21, 0.29), vAlpha * (1.0 - smoothstep(0.4, 1.0, d)) * ${opacity.toFixed(2)});
        }`,
      transparent: true, depthWrite: false,
    }));
    this.object.name = 'snowfall';
    this.object.frustumCulled = false;
  }

  /** `height`: a kép magassága képpontban, a pelyhek méretéhez. */
  update(dt: number, eye: Vector3, height: number): void {
    const u = this.object.material.uniforms;
    u['time']!.value += dt;
    (u['eye']!.value as Vector3).copy(eye);
    u['height']!.value = height / 2;
  }
}

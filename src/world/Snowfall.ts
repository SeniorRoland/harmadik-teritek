import { BufferGeometry, Float32BufferAttribute, Matrix4, Points, ShaderMaterial, Vector3 } from 'three';
import { CAR_LIGHT, STREET_LIGHT_GLSL } from './streetLight';
import { CELLAR, GROUND, HOUSE, MINE, ROOF, SNOWFALL } from '../config';

/** Hóesés a kamera körüli dobozban. A mozgást a videókártya számolja, a házban nem látszik. */
export class Snowfall {
  readonly object: Points<BufferGeometry, ShaderMaterial>;

  constructor() {
    const { plant: P, container: C, pumps: G, compressor: K } = MINE, up = 0.45;
    /** A bányaüzem tetői alatt sem esik: a doboz alaprajza és a teteje. */
    const roofs = [[P.x0, P.x1, P.z0, P.z1, P.ceiling + up], [P.upperFrom, P.x1, P.z0, P.z1, P.upperCeiling + up], [C.x0, C.x1, C.z0, C.z1, C.ceiling + C.roof], [G.x0, G.x1, G.z0, G.z1, G.height], [K.x0, K.x1, K.z0, K.z1, K.ceiling + up]] as const, f = (v: number) => v.toFixed(2);
    const { count, box, speed, wind, drift, size, opacity } = SNOWFALL;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(Float32Array.from({ length: count * 3 }, () => Math.random() * box), 3));
    geometry.setAttribute('seed', new Float32BufferAttribute(Float32Array.from({ length: count }, () => Math.random()), 1));
    const o = HOUSE.outerWall / 2;
    this.object = new Points(geometry, new ShaderMaterial({
      uniforms: {
        ...CAR_LIGHT, cabin: { value: new Matrix4().multiplyScalar(0) }, time: { value: 0 }, eye: { value: new Vector3() }, height: { value: 1 }, density: { value: 1.07 },
        houseMin: { value: new Vector3(-o, 0, -o) }, houseMax: { value: new Vector3(HOUSE.width + o, HOUSE.ceiling + ROOF.rise, HOUSE.depth + o) },
      },
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float time, height, density;
        uniform mat4 cabin;
        uniform vec3 eye, houseMin, houseMax;
        varying float vAlpha;
        varying vec3 vColor;
        ${STREET_LIGHT_GLSL}
        void main() {
          vec3 p = position;
          p.y -= time * ${speed.toFixed(3)} * (0.7 + 0.6 * seed);
          p.x += time * ${wind.toFixed(3)} + sin(time * (0.6 + seed) + seed * 40.0) * ${drift.toFixed(3)};
          p.z += cos(time * (0.5 + seed) + seed * 70.0) * ${drift.toFixed(3)};
          vec3 world = eye + mod(p - eye, ${box.toFixed(1)}) - ${(box / 2).toFixed(1)};
          bool inside = all(greaterThan(world, houseMin)) && all(lessThan(world, houseMax));
          // A pincelejáró is ház: a teteje alatt nem esik.
          inside = inside || (world.x > ${CELLAR.hut.x0.toFixed(2)} && world.x < ${CELLAR.hut.x1.toFixed(2)} && world.z > ${CELLAR.hut.z0.toFixed(2)} && world.z < 0.0 && world.y < ${CELLAR.hut.low.toFixed(2)} + (world.z - ${CELLAR.hut.z0.toFixed(2)}) * ${((CELLAR.hut.high - CELLAR.hut.low) / -CELLAR.hut.z0).toFixed(4)});
          if (world.x > ${f(MINE.from)}) {${roofs.map(([x0, x1, z0, z1, y]) => `
            inside = inside || (world.x > ${f(x0)} && world.x < ${f(x1)} && world.z > ${f(z0)} && world.z < ${f(z1)} && world.y < ${f(y)});`).join('')}
          }
          // Az autó utasterében sem esik: a doboz a saját terében egység méretű.
          vec3 seat = abs((cabin * vec4(world, 1.0)).xyz);
          inside = inside || (cabin[3][3] > 0.5 && max(seat.x, max(seat.y, seat.z)) < 1.0);
          vec4 view = viewMatrix * vec4(world, 1.0);
          float far = length(view.xyz);
          vAlpha = (inside || world.y < ${GROUND.level.toFixed(2)}) ? 0.0 : (1.0 - smoothstep(${(box * 0.3).toFixed(1)}, ${(box / 2).toFixed(1)}, far)) * smoothstep(0.9, 2.4, far);
          vAlpha *= 1.0 - smoothstep(density - 0.06, density, seed);
          gl_Position = vAlpha > 0.0 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
          vColor = vec3(0.27, 0.32, 0.41) + 0.9 * streetLight(world, vec3(0.0, 1.0, 0.0));
          gl_PointSize = max(1.5, ${size.toFixed(3)} * (0.6 + 0.8 * seed) * height * projectionMatrix[1][1] / max(0.1, -view.z));
        }`,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        varying vec3 vColor;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vColor, vAlpha * (1.0 - smoothstep(0.4, 1.0, d)) * ${opacity.toFixed(2)});
        }`,
      transparent: true, depthWrite: false,
    }));
    this.object.name = 'snowfall';
    this.object.frustumCulled = false;
  }

  /** Mennyire sűrű a hóesés, 0..1. */
  setDensity(share: number): void { this.object.material.uniforms['density']!.value = share * 1.07; }

  /** Az utastér doboza, amelyben nem esik; `undefined`, ha Dani nem az autóban ül. */
  setCabin(inverse: Matrix4 | undefined): void {
    const m = this.object.material.uniforms['cabin']!.value as Matrix4;
    if (inverse) m.copy(inverse); else m.elements[15] = 0;
  }

  /** `height`: a kép magassága képpontban, a pelyhek méretéhez. */
  update(dt: number, eye: Vector3, height: number): void {
    const u = this.object.material.uniforms;
    u['time']!.value += dt;
    (u['eye']!.value as Vector3).copy(eye);
    u['height']!.value = height / 2;
  }
}

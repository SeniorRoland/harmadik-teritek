import { Color, type MeshStandardMaterial } from 'three';
import { GROUND, STREET_LAMP as L, STREET_LAMPS } from '../config';

const f = (v: number) => v.toFixed(4);
const tint = new Color(L.color).multiplyScalar(L.intensity);
export const lampHead = (lamp: { x: number; z: number }) => ({ x: lamp.x, y: GROUND.level + L.height, z: lamp.z + L.arm });

/** Az utcai lámpák fénye egy ponton. Árnyék nélkül, ezért csak kinti felület kapja. */
export const STREET_LIGHT_GLSL = /* glsl */ `
const vec3 LAMPS[${STREET_LAMPS.length}] = vec3[](${STREET_LAMPS.map(lampHead).map((p) => `vec3(${f(p.x)}, ${f(p.y)}, ${f(p.z)})`).join(', ')});
vec3 streetLight(vec3 p, vec3 n) {
  float sum = 0.0;
  for (int i = 0; i < ${STREET_LAMPS.length}; i++) {
    vec3 d = LAMPS[i] - p;
    float q = dot(d, d), edge = 1.0 - q / ${f(L.range ** 2)};
    if (edge <= 0.0) continue;
    d /= sqrt(q);
    // Félgömb helyett lefelé nyíló ernyő; a hó a fény egy részét szétszórja.
    sum += (0.12 + 0.88 * max(dot(n, d), 0.0)) * smoothstep(0.05, 0.5, d.y) * edge * edge / (q + 1.5);
  }
  return vec3(${f(tint.r)}, ${f(tint.g)}, ${f(tint.b)}) * sum;
}`;

/** `surface`: a felület színének módosítása; benne a `wp` a pont, a `wn` a normál a világban. */
export function litByStreet(material: MeshStandardMaterial, key = 'street', surface = '', declarations = ''): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${STREET_LIGHT_GLSL}\n${declarations}\nvoid main() {`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 wp = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz, wn = (vec4(normal, 0.0) * viewMatrix).xyz;
        ${surface}`)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance += streetLight(wp, wn);');
  };
  material.customProgramCacheKey = () => key;
  return material;
}

/** Hó a felfelé néző részeken. */
export const snowOnTop = (from: number, to: number) => `
  float snowy = smoothstep(${f(from)}, ${f(to)}, wn.y + 0.25 * (fract(sin(dot(floor(wp * 23.0), vec3(12.9, 78.2, 37.7))) * 43758.5) - 0.5));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.68, 0.78), snowy);`;

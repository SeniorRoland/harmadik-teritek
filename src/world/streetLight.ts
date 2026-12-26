import { Color, type MeshStandardMaterial, Vector3, Vector4 } from 'three';
import { GROUND, PROLOGUE, STREET_LAMP as L, STREET_LAMPS } from '../config';

const f = (v: number) => v.toFixed(4);
const tint = new Color(L.color).multiplyScalar(L.intensity);
export const lampHead = (lamp: { x: number; z: number }) => ({ x: lamp.x, y: GROUND.level + L.height, z: lamp.z + L.arm });

const LAMPS = [...STREET_LAMPS, ...PROLOGUE.lamps];
const beam = new Color(...PROLOGUE.head.color);

/** Dani autójának lámpái, minden kinti anyagban közösek. A `w` az erősség; 0 mellett nem számolnak. A `Vector4` alapértéke `w = 1`, ezért kell kiírni. */
export const CAR_LIGHT = {
  carHead: { value: new Vector4(0, 0, 0, 0) }, carDir: { value: new Vector3(1, 0, 0) },
  /** A vészvillogó: az autó közepe. Az első és a hátsó lámpák innen a menetirányban vannak. */
  carBlink: { value: new Vector4(0, 0, 0, 0) },
};

/** Az utcai lámpák fénye egy ponton. Árnyék nélkül, ezért csak kinti felület kapja. */
export const STREET_LIGHT_GLSL = /* glsl */ `
uniform vec4 carHead, carBlink;
uniform vec3 carDir;
vec3 carLight(vec3 p, vec3 n) {
  vec3 sum = vec3(0.0);
  if (carHead.w > 0.0) {
    vec3 d = p - carHead.xyz;
    float q = dot(d, d);
    d /= sqrt(q);
    // Tompított fény: széles kúp, fölfelé hamar elfogy.
    float along = dot(d, carDir), up = d.y - carDir.y;
    float cone = smoothstep(0.72, 0.97, along) * (1.0 - 0.8 * smoothstep(-0.01, 0.14, up)) + 0.1 * smoothstep(0.2, 0.8, along);
    sum += vec3(${f(beam.r)}, ${f(beam.g)}, ${f(beam.b)}) * carHead.w * cone * (0.3 + 0.7 * max(-dot(n, d), 0.0)) / (q + 22.0);
  }
  if (carBlink.w > 0.0) for (int i = -1; i <= 1; i += 2) {
    vec3 d = carBlink.xyz + carDir * float(i) * ${f(PROLOGUE.blink.reach)} - p;
    float q = dot(d, d);
    sum += vec3(1.0, 0.32, 0.03) * carBlink.w * (0.3 + 0.7 * max(dot(n, d) / sqrt(q), 0.0)) / (q + 0.5);
  }
  return sum;
}
const vec3 LAMPS[${LAMPS.length}] = vec3[](${LAMPS.map(lampHead).map((p) => `vec3(${f(p.x)}, ${f(p.y)}, ${f(p.z)})`).join(', ')});
vec3 streetLight(vec3 p, vec3 n) {
  float sum = 0.0;
  for (int i = 0; i < ${LAMPS.length}; i++) {
    vec3 d = LAMPS[i] - p;
    float q = dot(d, d), edge = 1.0 - q / ${f(L.range ** 2)};
    if (edge <= 0.0) continue;
    d /= sqrt(q);
    // Félgömb helyett lefelé nyíló ernyő; a hó a fény egy részét szétszórja.
    sum += (0.12 + 0.88 * max(dot(n, d), 0.0)) * smoothstep(0.05, 0.5, d.y) * edge * edge / (q + 1.5);
  }
  return vec3(${f(tint.r)}, ${f(tint.g)}, ${f(tint.b)}) * sum + carLight(p, n);
}`;

/** `surface`: a felület színének módosítása; benne a `wp` a pont, a `wn` a normál a világban. */
export function litByStreet(material: MeshStandardMaterial, key = 'street', surface = '', declarations = ''): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, CAR_LIGHT);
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

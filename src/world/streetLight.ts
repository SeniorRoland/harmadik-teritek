import { Color, type MeshStandardMaterial, Vector3, Vector4 } from 'three';
import { GROUND, MINE, PICKET, PLOW, PROLOGUE, STREET_LAMP as L, STREET_LAMPS, YARD } from '../config';

const f = (v: number) => v.toFixed(4);
const tint = new Color(L.color).multiplyScalar(L.intensity);
export const lampHead = (lamp: { x: number; z: number }) => ({ x: lamp.x, y: GROUND.level + L.height, z: lamp.z + L.arm });

const LAMPS = [...STREET_LAMPS, ...PROLOGUE.lamps];
const mercury = new Color(MINE.lamp.color);
const beam = new Color(...PROLOGUE.head.color);

/** Dani autójának lámpái, minden kinti anyagban közösek. A `w` az erősség; 0 mellett nem számolnak. A `Vector4` alapértéke `w = 1`, ezért kell kiírni. */
export const CAR_LIGHT = {
  carHead: { value: new Vector4(0, 0, 0, 0) }, carDir: { value: new Vector3(1, 0, 0) },
  /** A vészvillogó: az autó közepe. Az első és a hátsó lámpák innen a menetirányban vannak. */
  carBlink: { value: new Vector4(0, 0, 0, 0) },
  /** A hókotró forgó sárga lámpája, és merre néz éppen. A `beaconDir.y` 1, ha nem forog, csak derengő (villódzáscsökkentés). */
  beacon: { value: new Vector4(0, 0, 0, 0) }, beaconDir: { value: new Vector3(1, 0, 0) },
  /** A bányaudvar higanygőzlámpája (4. fejezet): hely és fényerő; 0, ha nem ég, vagy a játékos nem ott jár. */
  yardLamp: { value: new Vector4(0, 0, 0, 0) },
  /** A fényszóró előtt járó alakok (x, z, magasság, van-e): hosszú árnyékot vetnek a hóra. */
  walkers: { value: [new Vector4(0, 0, 0, 0), new Vector4(0, 0, 0, 0)] },
};

/** Az utcai lámpák fénye egy ponton. Árnyék nélkül, ezért csak kinti felület kapja. */
export const STREET_LIGHT_GLSL = /* glsl */ `
#ifndef FOOTPRINT
#define FOOTPRINT(v) 0.0
#endif
uniform vec4 carHead, carBlink, beacon, yardLamp, walkers[2];
uniform vec3 carDir, beaconDir;
// A kerítés és az alakok árnyéka a fényszóró fényében. Csak az utcáról az udvarra vetülő fényre számol.
float headShade(vec3 p) {
  float shade = 1.0;
  if (carHead.z > ${f(YARD.gate.z)}) {
    // A sugár itt metszi a kerítés síkját. Ahol egy képpont több lécet fog át, ott a lécek átlaga látszik, különben hullámozna.
    vec3 c = mix(carHead.xyz, p, (${f(YARD.gate.z)} - carHead.z) / (min(p.z, ${f(YARD.gate.z)}) - carHead.z));
    float fine = FOOTPRINT(c.x) / ${f(PICKET.width + PICKET.gap)};
    if (p.z < ${f(YARD.gate.z)}) {
      float fence = smoothstep(${f(YARD.gateWidth / 2 - 0.05)}, ${f(YARD.gateWidth / 2 + 0.05)}, abs(c.x - ${f(YARD.gate.x)})) * (1.0 - smoothstep(${f(YARD.fenceHeight - 0.05)}, ${f(YARD.fenceHeight + 0.05)}, c.y - ${f(GROUND.level)}));
      float gap = abs(fract(c.x / ${f(PICKET.width + PICKET.gap)}) - 0.5) * 2.0;
      float open = mix(smoothstep(0.62, 0.8, gap), ${f(PICKET.gap / (PICKET.width + PICKET.gap))}, max(smoothstep(0.2, 0.55, fine), 0.75 * smoothstep(1.0, 11.0, ${f(YARD.gate.z)} - p.z)));
      shade = mix(1.0, open, fence);
    }
    vec2 ray = p.xz - carHead.xz;
    float len = max(length(ray), 0.001);
    ray /= len;
    for (int i = 0; i < 2; i++) if (walkers[i].w > 0.0) {
      vec2 to = walkers[i].xy - carHead.xz;
      float along = dot(to, ray), aside = abs(to.x * ray.y - to.y * ray.x), y = mix(carHead.y, p.y, along / len);
      // A lapos kabát alul széles, a fej keskeny.
      float up = (y - ${f(GROUND.level)}) / walkers[i].z, half_ = up > 0.86 ? 0.1 : 0.24;
      if (along > 0.0 && along < len - 0.02 && up < 1.0) shade *= smoothstep(half_ - 0.05, half_ + 0.09, aside);
    }
  }
  return shade;
}
vec3 carLight(vec3 p, vec3 n) {
  vec3 sum = vec3(0.0);
  if (carHead.w > 0.0) {
    vec3 d = p - carHead.xyz;
    float q = dot(d, d);
    d /= sqrt(q);
    // Tompított fény: széles kúp, fölfelé hamar elfogy.
    float along = dot(d, carDir), up = d.y - carDir.y;
    float cone = smoothstep(0.72, 0.97, along) * (1.0 - 0.8 * smoothstep(-0.01, 0.14, up)) + 0.1 * smoothstep(0.2, 0.8, along);
    sum += vec3(${f(beam.r)}, ${f(beam.g)}, ${f(beam.b)}) * headShade(p) * carHead.w * cone * (0.3 + 0.7 * max(-dot(n, d), 0.0)) / (q + 22.0);
  }
  if (carBlink.w > 0.0) for (int i = -1; i <= 1; i += 2) {
    vec3 d = carBlink.xyz + carDir * float(i) * ${f(PROLOGUE.blink.reach)} - p;
    float q = dot(d, d);
    sum += vec3(1.0, 0.32, 0.03) * carBlink.w * (0.3 + 0.7 * max(dot(n, d) / sqrt(q), 0.0)) / (q + 0.5);
  }
  if (beacon.w > 0.0) {
    vec3 d = beacon.xyz - p;
    float q = dot(d, d), flat_ = max(length(d.xz), 0.001);
    float sweep = mix(smoothstep(${f(PLOW.beacon.edge)}, 1.0, dot(-d.xz / flat_, beaconDir.xz)), ${f(PLOW.beacon.still)}, beaconDir.y);
    sum += vec3(1.0, 0.42, 0.04) * beacon.w * (0.03 + sweep) * (0.3 + 0.7 * max(dot(n, d) / sqrt(q), 0.0)) / (q + 12.0);
  }
  if (yardLamp.w > 0.0) {
    vec3 d = yardLamp.xyz - p;
    float q = dot(d, d);
    d /= sqrt(q);
    sum += vec3(${f(mercury.r)}, ${f(mercury.g)}, ${f(mercury.b)}) * yardLamp.w * (0.08 + 0.92 * max(dot(n, d), 0.0)) * smoothstep(-0.12, 0.22, d.y) / (q + 1.0);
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
      .replace('void main() {', `#define FOOTPRINT(v) fwidth(v)\n${STREET_LIGHT_GLSL}\n${declarations}\nvoid main() {`)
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

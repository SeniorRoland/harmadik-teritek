import { ShaderChunk } from 'three';
import { FOG, HOUSE, PLACEMENTS, ROOMS } from '../config';
import { MODELS } from '../core/assetManifest';
import { BLAZE_AIR_GLSL, BLAZE_SURFACE_GLSL } from './blaze';

const f = (v: number) => v.toFixed(5);
const vec = (v: readonly number[]) => `vec3(${v.map(f).join(', ')})`;
const living = ROOMS.find((r) => r.id === 'living')!, { haze } = FOG;
const hearth = [PLACEMENTS.fireplace.x + MODELS.fireplace.size[2] / 2, 0.7, PLACEMENTS.fireplace.z];

/** Térbeli értékzaj a levegőhöz, a füsthöz és a koromhoz. */
export const AIR_NOISE_GLSL = /* glsl */ `
float airHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float airNoise(vec3 x) {
  vec3 i = floor(x), u = fract(x);
  u = u * u * (3.0 - 2.0 * u);
  return mix(mix(mix(airHash(i), airHash(i + vec3(1, 0, 0)), u.x), mix(airHash(i + vec3(0, 1, 0)), airHash(i + vec3(1, 1, 0)), u.x), u.y),
    mix(mix(airHash(i + vec3(0, 0, 1)), airHash(i + vec3(1, 0, 1)), u.x), mix(airHash(i + vec3(0, 1, 1)), airHash(i + vec3(1, 1, 1)), u.x), u.y), u.z);
}`;

/**
 * A Three.js ködének cseréje. A néző és a felület közti szakaszt a ház doboza kettévágja: kint hideg köd,
 * bent füstös, a tűz felé derengő levegő. A jelenet köde `Fog`: a `near` a kinti sűrűség, a `far` az idő másodpercben.
 * Az importálása elég, de az első kirajzolás előtt kell megtörténnie.
 */
ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogView;\n#endif';
ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogView = mvPosition.xyz;\n#endif';
ShaderChunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
uniform vec3 fogColor;
uniform float fogNear, fogFar;
varying vec3 vFogView;
${AIR_NOISE_GLSL}
#ifdef BLAZE
${BLAZE_AIR_GLSL}
${BLAZE_SURFACE_GLSL}
#endif
vec3 atmosphere(vec3 color, vec3 albedo, vec3 n) {
  vec3 ray = (vec4(vFogView, 0.0) * viewMatrix).xyz;
  float far = length(ray);
  vec3 dir = ray / max(far, 1e-4);
  // Az égő ház: a füst a benti levegő helyére lép.
#ifdef BLAZE
  color = blazeShade(color, albedo, dot(n, n) > 0.0 ? transformDirectionByInverseViewMatrix(n, viewMatrix) : -dir, cameraPosition + ray, dir);
  vec4 air = blazeAir(cameraPosition + ray, -vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z));
  color = color * air.a + air.rgb;
#endif
  vec3 inv = 1.0 / mix(dir, vec3(1e-5), vec3(lessThan(abs(dir), vec3(1e-5))));
  vec3 a = (vec3(0.0) - cameraPosition) * inv, b = (${vec([HOUSE.width, HOUSE.ceiling, HOUSE.depth])} - cameraPosition) * inv;
  vec3 lo = min(a, b), hi = max(a, b);
  float t0 = clamp(max(lo.x, max(lo.y, lo.z)), 0.0, far), t1 = clamp(min(hi.x, min(hi.y, hi.z)), 0.0, far);
  if (t1 <= t0) return mix(fogColor, color, exp(-fogNear * far));
  color = mix(fogColor, color, exp(-fogNear * (far - t1)));
#ifndef BLAZE
  vec3 mid = cameraPosition + dir * (t0 + t1) * 0.5;
  vec3 drift = vec3(0.7, -0.35, 0.5) * fogFar * ${f(haze.drift)};
  float wisps = 0.65 * airNoise(mid * 1.3 + drift) + 0.35 * airNoise(mid * 3.1 + drift * 1.7);
  float density = ${f(haze.density)} * (0.25 + 1.5 * wisps) * (0.7 + 0.6 * mid.y / ${f(HOUSE.ceiling)});
  vec3 toFire = mid - ${vec(hearth)};
  float open = smoothstep(${f(living.x1 + 0.1)}, ${f(living.x1 - 0.1)}, mid.x) * smoothstep(${f(living.z0 - 0.1)}, ${f(living.z0 + 0.1)}, mid.z);
  vec3 glow = ${vec(haze.color)} + ${vec(haze.fire)} * open / (${f(haze.reach)} + dot(toFire, toFire));
  color = mix(glow, color, exp(-density * (t1 - t0)));
#endif
  return mix(fogColor, color, exp(-fogNear * t0));
}
#endif`;
ShaderChunk.fog_fragment = '#ifdef USE_FOG\n #ifdef STANDARD\n gl_FragColor.rgb = atmosphere(gl_FragColor.rgb, diffuseColor.rgb, normal);\n #else\n gl_FragColor.rgb = atmosphere(gl_FragColor.rgb, vec3(0.0), vec3(0.0));\n #endif\n#endif';

/** Saját árnyalóknak: mennyi látszik a kinti ködön át. */
export const OUTDOOR_FADE_GLSL = `float outdoorFade(vec3 world) { return exp(-${f(FOG.density)} * distance(world, cameraPosition)); }`;

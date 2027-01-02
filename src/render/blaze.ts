import { type Material, Mesh, type Object3D, Points, ShaderLib, ShaderMaterial } from 'three';
import { BLAZE } from '../config';

const f = (v: number) => v.toFixed(5), vec = (v: readonly number[]) => `vec3(${v.map(f).join(', ')})`;
const { smoke: S, light: L } = BLAZE;

/** Ennyi helyiség füstje és tüze fér az értékek közé. */
export const BLAZE_ROOMS = 6;
const HEAD = 3, EACH = 5, SIZE = HEAD + BLAZE_ROOMS * EACH;

/**
 * Az égő ház közös értékei (SPEC-5 6.): ugyanezt a tömböt olvassa minden felület és minden láng.
 * [0]: ég-e, az idő, a telefon szórt fénye a füstben, a tető izzó széle; [1], [2]: a kinti fények.
 * Helyiségenként öt: legkisebb sarok és a füst alja; legnagyobb sarok és a sűrűség; két fény; korom, izzás sugara.
 */
export const blazeValues = new Float32Array(SIZE * 4);
export const roomOffset = (i: number): number => (HEAD + i * EACH) * 4;
export const ROOM_FLOATS = EACH * 4;

/** A `blaze` tömb és a füst a szakaszon a szem és a felület közt: `rgb` a derengése, `a` az áteresztése. Kell hozzá az `airNoise`. A zaj a cikluson kívül van: így gyorsan fordul. */
export const BLAZE_AIR_GLSL = /* glsl */ `
uniform vec4 blaze[${SIZE}];
vec4 blazeAir(vec3 world, vec3 ahead) {
  vec3 ray = world - cameraPosition;
  float far = length(ray);
  vec3 dir = ray / max(far, 1e-4);
  vec3 inv = 1.0 / mix(dir, vec3(1e-5), vec3(lessThan(abs(dir), vec3(1e-5))));
  vec3 drift = vec3(0.3, -1.0, 0.24) * blaze[0].y * ${f(S.drift)}, mid = cameraPosition + dir * min(far * 0.5, ${f(S.reach)});
  float n = 0.65 * airNoise(mid * 1.5 + drift) + 0.35 * airNoise(mid * 3.9 + drift * 1.9), wave = (n - 0.5) * ${f(S.wave)};
  float beam = blaze[0].z * pow(max(dot(dir, ahead), 0.0), 26.0);
  vec4 air = vec4(0.0, 0.0, 0.0, 1.0);
  for (int i = 0; i < ${BLAZE_ROOMS}; i++) {
    vec4 lo = blaze[${HEAD} + i * ${EACH}], hi = blaze[${HEAD + 1} + i * ${EACH}], one = blaze[${HEAD + 2} + i * ${EACH}], two = blaze[${HEAD + 3} + i * ${EACH}];
    vec3 a = (lo.xyz - cameraPosition) * inv, b = (hi.xyz - cameraPosition) * inv, near = min(a, b), last = max(a, b);
    float t0 = clamp(max(near.x, max(near.y, near.z)), 0.0, far), t1 = clamp(min(last.x, min(last.y, last.z)), 0.0, far), run = max(0.0, t1 - t0);
    // A sűrűség a füst alja fölött fokozatosan nő: az integrálja a szakasz két végének magasságából adódik.
    vec2 y = cameraPosition.y + dir.y * vec2(t0, t1) - lo.w - wave, h = clamp(y, 0.0, ${f(S.ramp)}), fill = h * h * ${f(0.5 / S.ramp)} + max(y - ${f(S.ramp)}, 0.0);
    float dy = y.y - y.x, mean = abs(dy) > 0.02 ? (fill.y - fill.x) / dy : clamp((y.x + y.y) * ${f(0.5 / S.ramp)}, 0.0, 1.0);
    float through = exp(-hi.w * (0.6 + 0.8 * n) * (${f(S.thin)} + mean) * run);
    // A két tűz derengése a szakasz mentén, zárt alakban.
    vec3 p = one.xyz - cameraPosition, q = two.xyz - cameraPosition;
    vec2 at = vec2(dot(p, dir), dot(q, dir)), off = sqrt(max(vec2(dot(p, p), dot(q, q)) - at * at, 0.0) + 0.12);
    vec2 lit = vec2(one.w, two.w) * (atan((t1 - at) / off) - atan((t0 - at) / off)) / off;
    vec3 glow = ${vec(S.color)} + ${vec(S.glow)} * ((lit.x + lit.y) * ${f(S.scatter)} / max(run, 0.35)) + vec3(0.8, 0.88, 1.0) * (t0 <= 0.0 ? beam : 0.0);
    air.rgb += air.a * (1.0 - through) * (0.7 + 0.6 * n) * glow;
    air.a *= through;
  }
  return air;
}`;

/** Felületek: a tűz fénye, a korom és az izzó, elszenesedett foltok. Előbb megkeresi a helyiséget, utána egyszer számol. */
export const BLAZE_SURFACE_GLSL = /* glsl */ `
vec3 blazeShade(vec3 color, vec3 albedo, vec3 n, vec3 world, vec3 dir) {
  vec3 p = world - dir * 0.05;
  // Kint: a tető és az ablak fénye, korom nélkül.
  vec4 one = blaze[1], two = blaze[2];
  vec2 look = vec2(0.0, blaze[0].w);
  float base = 0.0;
  for (int i = 0; i < ${BLAZE_ROOMS}; i++) {
    vec4 lo = blaze[${HEAD} + i * ${EACH}], hi = blaze[${HEAD + 1} + i * ${EACH}];
    bool inside = all(greaterThan(p, lo.xyz)) && all(lessThan(p, hi.xyz)) && hi.w > 0.0;
    one = inside ? blaze[${HEAD + 2} + i * ${EACH}] : one;
    two = inside ? blaze[${HEAD + 3} + i * ${EACH}] : two;
    look = inside ? blaze[${HEAD + 4} + i * ${EACH}].xy : look;
    base = inside ? lo.w : base;
  }
  float rough = airNoise(p * 2.1) * 0.65 + airNoise(p * 6.3) * 0.35;
  float clean = 1.0 - 0.93 * look.x * smoothstep(-0.55, 0.5, p.y - base + (rough - 0.5) * 1.1);
  float burnt = 1.0 - smoothstep(0.55, 1.0, distance(p, one.xyz) / max(look.y, 0.01) + (rough - 0.5) * 0.7);
  vec3 a = one.xyz - p, b = two.xyz - p;
  vec2 away = vec2(dot(a, a), dot(b, b)), facing = clamp(vec2(dot(n, a), dot(n, b)) / sqrt(away + 1e-4) * 0.8 + 0.2, 0.0, 1.0);
  vec2 lit = vec2(one.w, two.w) * (facing / (away + ${f(L.near)}) + ${f(L.bounce)});
  color = (color * ${f(L.keep)} + albedo * ${vec(L.color)} * (lit.x * (1.0 - 0.85 * burnt) + lit.y)) * clean;
  // Kiégett felület: fekete szén, a repedéseiben lassan lüktető parázs.
  // A szén kockásan repedezik, mint a kandalló hasábjai: a repedés a felület síkjában fut.
  vec3 q = abs(fract(p * vec3(15.0, 19.0, 15.0) + vec3(4.2, 3.1, -3.7) * (airNoise(p * 7.0) - 0.5)) - 0.5) * (1.0 - smoothstep(0.55, 0.85, abs(n)));
  float vein = smoothstep(0.34, 0.5, max(q.x, max(q.y, q.z))) * smoothstep(0.52, 0.78, rough + 0.25 * (airNoise(p * 23.0) - 0.5)), pulse = 0.72 + 0.28 * sin(blaze[0].y * 1.3 + rough * 17.0 + p.x * 3.0);
  return mix(color, color * 0.16 + vec3(1.5, 0.2, 0.012) * vein * pulse, burnt);
}`;

/** Az égő ház anyagai: csak ezzel a jelölővel fordul beléjük a füst és a korom, a többi fejezet árnyalói változatlanok. */
export function setBurning(root: Object3D, on: boolean): void {
  const seen = new Set<Material>();
  root.traverse((o) => { if (o instanceof Mesh || o instanceof Points) for (const m of [o.material].flat() as Material[]) seen.add(m); });
  for (const m of seen) {
    if (m instanceof ShaderMaterial || (m.defines !== undefined && 'BLAZE' in m.defines) === on) continue;
    if (on) m.defines = { ...m.defines, BLAZE: '' };
    else if (m.defines) { const { BLAZE: _, ...rest } = m.defines; m.defines = rest; }
    m.needsUpdate = true;
  }
}

// Minden beépített anyag ugyanazt a tömböt kapja: másoláskor a típusos tömb hivatkozás marad.
for (const shader of Object.values(ShaderLib)) if ('fogColor' in shader.uniforms) shader.uniforms['blaze'] = { value: blazeValues };

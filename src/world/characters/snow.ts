import { BufferAttribute, type MeshStandardMaterial, type SkinnedMesh, Vector3 } from 'three';
import { SNOW_ON_CLOTHES as S } from '../../config';

/** A ruhán lévő hó mennyisége, 0..1: kint gyűlik, bent olvad. */
export const snowAfter = (snow: number, outside: boolean, dt: number): number =>
  Math.min(1, Math.max(0, snow + (outside ? dt / S.gatherTime : -dt / S.meltTime)));

/** A foltok a nyugalmi állás szerinti helyükhöz kötődnek, így járás közben nem vándorolnak a ruhán. */
export function markSnowPlaces(mesh: SkinnedMesh): void {
  const { count } = mesh.geometry.getAttribute('position'), places = new Float32Array(count * 3), v = new Vector3();
  for (let i = 0; i < count; i++) mesh.localToWorld(mesh.getVertexPosition(i, v)).toArray(places, i * 3);
  mesh.geometry.setAttribute('snowPlace', new BufferAttribute(places, 3));
}

/** Hó a felfelé néző részeken: sapka, váll, sál, cipőorr; máshol elszórt pelyhek. */
export function snowy(material: MeshStandardMaterial, amount: { value: number }): void {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey(), f = (x: number) => x.toFixed(3);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms['snowAmount'] = amount;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec3 snowPlace;\nvarying vec3 vSnowPlace;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnowPlace = snowPlace;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', /* glsl */ `uniform float snowAmount;
        varying vec3 vSnowPlace;
        float snowHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        float snowNoise(vec3 p) {
          vec3 i = floor(p), t = fract(p); t = t * t * (3.0 - 2.0 * t);
          vec2 e = vec2(0.0, 1.0);
          return mix(mix(mix(snowHash(i), snowHash(i + e.yxx), t.x), mix(snowHash(i + e.xyx), snowHash(i + e.yyx), t.x), t.y),
            mix(mix(snowHash(i + e.xxy), snowHash(i + e.yxy), t.x), mix(snowHash(i + e.xyy), snowHash(i + e.yyy), t.x), t.y), t.z);
        }
        void main() {`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        if (snowAmount > 0.0) {
          vec3 at = vSnowPlace + 10.0;
          float up = dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          float grain = 0.55 * snowNoise(at * ${f(S.patch)}) + 0.45 * snowNoise(at * ${f(S.grain)});
          float cover = smoothstep(0.0, ${f(S.edge)}, up + (grain - 0.5) * ${f(S.ragged)} - mix(${f(S.from)}, ${f(S.to)}, snowAmount));
          cover *= 1.0 - step(${f(S.bareShin[0])}, vSnowPlace.y) * step(vSnowPlace.y, ${f(S.bareShin[1])});
          vec3 cell = floor(at * ${f(S.flakes)}), spot = fract(at * ${f(S.flakes)}) - 0.5;
          float flake = step(1.0 - ${f(S.flakeShare)} * snowAmount, snowHash(cell)) * smoothstep(0.4, 0.2, length(spot)) * smoothstep(-0.5, 0.3, up);
          float snow = max(cover, flake * 0.8);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${S.color.map(f).join(', ')}), snow);
          roughnessFactor = mix(roughnessFactor, 0.9, snow);
        }`);
  };
  material.customProgramCacheKey = () => `${key}|snow`;
}

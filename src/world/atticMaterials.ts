import { DoubleSide, MeshStandardMaterial } from 'three';
import type { LoftKind } from './decor/LoftKit';
import { NOISE_GLSL } from './noise';
import { SURFACE_IDS, type SurfaceId, type Surfaces } from './surfaces';

/** Por a felfelé néző lapokon: évtizedek óta senki sem nyúlt hozzájuk. */
export function dusty<M extends MeshStandardMaterial>(material: M, amount = 0.6): M {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec4 vDust;\nvoid main() {')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvDust = vec4((modelMatrix * vec4(transformed, 1.0)).xyz, normalize(mat3(modelMatrix) * objectNormal).y);');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `varying vec4 vDust;\n${NOISE_GLSL}\nvoid main() {`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float dustSpeck = vnoise(vDust.xz * 9.0 + vDust.y * 5.0) * 0.6 + vnoise(vDust.xz * 41.0) * 0.4;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.163, 0.15), smoothstep(0.3, 0.95, vDust.w) * ${amount.toFixed(2)} * (0.4 + 0.6 * dustSpeck));`);
  };
  material.customProgramCacheKey = () => `attic-dust-${amount}`;
  return material;
}

/** A padlás anyagai: a ház textúráiból és a saját öreg felületeiből, porral. */
export function loftMaterial(surfaces: Surfaces, kind: LoftKind, dust?: number): MeshStandardMaterial {
  const known = (SURFACE_IDS as readonly string[]).includes(kind);
  const material = known ? surfaces.variant(kind as SurfaceId) : new MeshStandardMaterial({ roughness: 0.3 });
  material.vertexColors = true;
  if (kind === 'iron') material.metalness = 0.35;
  if (kind === 'linen') material.side = DoubleSide;
  return dusty(material, dust);
}

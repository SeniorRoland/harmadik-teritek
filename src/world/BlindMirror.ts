import { Color, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import { BATH_MIRROR as M, PLACEMENTS } from '../config';
import { MODELS } from '../core/assetManifest';
import { NOISE_GLSL } from './noise';

const f = (n: number) => n.toFixed(4);

/**
 * A fürdő vak tükre: a szoba elmosódott fényét mutatja, benne a néző sötét, arctalan alakjával.
 * Nem valódi tükörkép: a lap minden pontján kiszámolja, a kétszer olyan messze álló alak melyik része látszana ott.
 */
export function createBlindMirror(): Mesh<PlaneGeometry, MeshStandardMaterial> {
  const at = PLACEMENTS.bathroomMirror, [w, h] = M.size;
  const material = new MeshStandardMaterial({ color: M.color, metalness: 0.9, roughness: M.roughness });
  const tarnish = new Color(M.tarnish), { drop, radius } = M.shoulders;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vMirrorAt; varying vec2 vMirrorUv;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMirrorAt = (modelMatrix * vec4(position, 1.0)).xyz; vMirrorUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `varying vec3 vMirrorAt; varying vec2 vMirrorUv;\n${NOISE_GLSL}\nvoid main() {`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
        // Az alak a szemhez képest: oldalra és felfelé.
        vec2 body = (vMirrorAt.zy - cameraPosition.zy) * 2.0;
        body += (vec2(fbm(vMirrorUv * 7.0), fbm(vMirrorUv * 7.0 + 31.0)) - 0.5) * 0.09;
        float head = length(body / vec2(${f(M.head[0])}, ${f(M.head[1])}));
        float torso = length((body + vec2(0.0, ${f(drop)})) / vec2(${f(radius[0])}, ${f(radius[1])}));
        float figure = 1.0 - smoothstep(1.0 - ${f(M.soft)}, 1.0 + ${f(M.soft)}, min(head, torso));
        // A foncsor a szélektől befelé foltosodik.
        vec2 edge = min(vMirrorUv, 1.0 - vMirrorUv);
        float rot = smoothstep(0.5, 0.86, fbm(vMirrorUv * vec2(6.0, 9.0)) + 0.28 * (1.0 - smoothstep(0.0, 0.16, min(edge.x, edge.y))));
        diffuseColor.rgb *= 1.0 - ${f(M.darkness)} * figure;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${tarnish.toArray().map(f).join(', ')}), rot * 0.7);
        roughnessFactor = clamp(roughnessFactor + 0.4 * rot + 0.12 * fbm(vMirrorUv * 14.0), 0.0, 1.0);`);
  };
  const mesh = new Mesh(new PlaneGeometry(w, h), material);
  mesh.name = 'blind-mirror';
  mesh.rotation.y = -Math.PI / 2;
  mesh.position.set(at.x + MODELS.bathroomMirror.size[2] / 2 - M.depth, at.y, at.z);
  mesh.receiveShadow = true;
  return mesh;
}

import { Color, type MeshStandardMaterial, Vector3 } from 'three';
import { MINE as M } from '../../config';

const { desk: D, recorder: R, power: { bulb: U } } = M, f = (v: number) => v.toFixed(4);
/** A diszpécserszoba fényei: a lefelé fordított asztali lámpa, a magnó skálája és az emeleti izzó. */
export const DESK_LIGHT = {
  deskAt: { value: [new Vector3(D.x, D.y, D.z), new Vector3(R.x - R.scale.out, R.y + R.scale.up, R.z + R.scale.side), new Vector3(U.x, U.y, U.z)] },
  deskColor: { value: [new Color(0), new Color(0), new Color(0)] },
};

/** Közvetlen fény árnyék nélkül. A lámpáé csak az ernyő alá esik, és nem jut át a födémen. */
export function litByDesk<T extends MeshStandardMaterial>(material: T): T {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, DESK_LIGHT);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 deskAt[3], deskColor[3];\nvoid main() {')
      .replace('#include <lights_fragment_end>', /* glsl */ `
        for (int i = 0; i < 3; i++) {
          vec3 toDesk = (viewMatrix * vec4(deskAt[i], 1.0)).xyz - geometryPosition;
          float reach = length(toDesk), rise = dot(toDesk / reach, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          float over = step(${f(D.floor)}, deskAt[i].y - rise * reach), under = i == 0 ? mix(${f(D.bounce)}, 1.0, smoothstep(${f(D.spread[0])}, ${f(D.spread[1])}, rise)) : 1.0;
          IncidentLight desk;
          desk.direction = toDesk / reach;
          desk.color = deskColor[i] * over * under / max(reach * reach, 0.02);
          desk.visible = true;
          RE_Direct(desk, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
        }
        #include <lights_fragment_end>`);
  };
  material.customProgramCacheKey = () => `${key}|desk`;
  return material;
}

/** `level`: 0 áram nélkül, 1 teljes fénnyel; `upper`: az emeleti izzó. */
export function shineDesk(level: number, upper = 0): void {
  DESK_LIGHT.deskColor.value[0]!.set(D.color).multiplyScalar(D.intensity * level);
  DESK_LIGHT.deskColor.value[1]!.set(R.scale.color).multiplyScalar(R.scale.intensity * level);
  DESK_LIGHT.deskColor.value[2]!.set(U.color).multiplyScalar(U.intensity * upper);
}

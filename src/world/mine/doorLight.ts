import { Color, MathUtils, type MeshStandardMaterial, Vector2, Vector3, Vector4 } from 'three';
import { CHAPTER4, MINE as M, PLOW } from '../../config';
import { CAR_LIGHT } from '../streetLight';

const { doors, doorLight: D } = M, door = doors.find((d) => d.id === 'mine-compressor')!, f = (n: number) => n.toFixed(4);
/** A rés a lap széle mentén fut, a tokon belül. */
const EDGE = M.ironDoor.inset + D.crack, Z0 = door.z - door.width / 2 + EDGE, Z1 = door.z + door.width / 2 - EDGE, TOP = door.height - EDGE, cos = (deg: number) => Math.cos(MathUtils.degToRad(deg)), WARM = new Color(CHAPTER4.pumps.gabor.torch.color);
/** A kompresszorház ajtónyílásának szabad része: honnan (z), és mennyi szűrődik be a csukott ajtó résein. */
export const DOORWAY = { value: new Vector2(Z1, 1) };
/** Gábor zseblámpája az ajtó előtt: hely és erősség (`w`; 0, ha nincs ott), és merre világít. */
export const TORCH = { at: { value: new Vector4(0, 0, 0, 0) }, dir: { value: new Vector3(1, 0, 0) } };
/** Az ajtólap a zsanérjától (`Z0`) nyílik kifelé: amennyit még eltakar. */
export function openDoorway(angle: number): void { DOORWAY.value.set(Z0 + Math.max(0, Math.cos(angle)) * (Z1 - Z0), angle === 0 ? 1 : 0); }

/** A hókotró forgófénye és Gábor zseblámpája a kompresszorházban: csak az ajtónyíláson és a réseken át jut be, ezért végigsöpör a falakon (SPEC-4 8.6). */
export function litThroughDoor<T extends MeshStandardMaterial>(material: T): T {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, { sweepAt: CAR_LIGHT.beacon, sweepDir: CAR_LIGHT.beaconDir, doorway: DOORWAY, torchAt: TORCH.at, torchDir: TORCH.dir });
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', /* glsl */ `uniform vec4 sweepAt, torchAt;
uniform vec3 sweepDir, torchDir;
uniform vec2 doorway;
// Mennyi jut be a lámpától (way) az ajtónyíláson, illetve csukott ajtónál a réseken.
float throughDoor(vec3 here, vec3 way) {
  if (here.x <= ${f(door.x)} || way.x >= 0.0) return 0.0;
  // Hol metszi a lámpához vezető egyenes az ajtó síkját.
  vec3 gate = here + way * ((${f(door.x)} - here.x) / way.x);
  float inside = smoothstep(${f(Z0 - D.crack)}, ${f(Z0 - D.crack + D.soft)}, gate.z) * smoothstep(${f(Z1 + D.crack)}, ${f(Z1 + D.crack - D.soft)}, gate.z) * smoothstep(${f(TOP + D.crack)}, ${f(TOP + D.crack - D.soft)}, gate.y);
  float slit = 1.0 - smoothstep(${f(D.crack * 0.4)}, ${f(D.crack)}, min(min(abs(gate.z - ${f(Z0)}), abs(gate.z - ${f(Z1)})), abs(gate.y - ${f(TOP)})));
  return max(smoothstep(doorway.x - ${f(D.soft)}, doorway.x + ${f(D.soft)}, gate.z) * (1.0 - doorway.y), slit * doorway.y) * inside;
}
void main() {`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        if (sweepAt.w > 0.0 || torchAt.w > 0.0) {
          mat3 toWorld = transpose(mat3(viewMatrix));
          vec3 here = cameraPosition - toWorld * vViewPosition, face = toWorld * normal;
          if (sweepAt.w > 0.0) {
            vec3 way = sweepAt.xyz - here;
            float far = length(way.xz), beam = mix(smoothstep(${f(PLOW.beacon.edge)}, 1.0, dot(-way.xz / far, sweepDir.xz)), ${f(PLOW.beacon.still)}, sweepDir.y);
            totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.42, 0.04) * sweepAt.w * ${f(D.gain)} * throughDoor(here, way) * beam * (0.25 + 0.75 * max(dot(face, normalize(way)), 0.0)) / (far * far + 12.0);
          }
          if (torchAt.w > 0.0) {
            vec3 way = torchAt.xyz - here;
            float far = length(way), beam = smoothstep(${f(cos(D.torch.outer))}, ${f(cos(D.torch.inner))}, dot(-way / far, torchDir));
            totalEmissiveRadiance += diffuseColor.rgb * vec3(${f(WARM.r)}, ${f(WARM.g)}, ${f(WARM.b)}) * torchAt.w * ${f(D.torch.gain)} * mix(1.0, ${f(D.torch.leak)}, doorway.y) * throughDoor(here, way) * beam * (0.25 + 0.75 * max(dot(face, way / far), 0.0)) / (far * far + 4.0);
          }
        }`);
  };
  material.customProgramCacheKey = () => `door-light-${key}`;
  return material;
}

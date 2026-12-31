import { type MeshStandardMaterial, Vector2 } from 'three';
import { MINE as M, PLOW } from '../../config';
import { CAR_LIGHT } from '../streetLight';

const { doors, doorLight: D } = M, door = doors.find((d) => d.id === 'mine-compressor')!, f = (n: number) => n.toFixed(4);
const Z0 = door.z - door.width / 2, Z1 = door.z + door.width / 2, TOP = door.height;
/** A kompresszorház ajtónyílásának szabad része: honnan (z), és mennyi szűrődik be a csukott ajtó résein. */
export const DOORWAY = { value: new Vector2(Z1, 1) };
/** Az ajtólap a zsanérjától (`Z0`) nyílik kifelé: amennyit még eltakar. */
export function openDoorway(angle: number): void { DOORWAY.value.set(Z0 + Math.max(0, Math.cos(angle)) * door.width, angle === 0 ? 1 : 0); }

/** A hókotró forgófénye a kompresszorházban: csak az ajtónyíláson és a réseken át jut be, ezért végigsöpör a falakon (SPEC-4 8.6). */
export function litThroughDoor<T extends MeshStandardMaterial>(material: T): T {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, { sweepAt: CAR_LIGHT.beacon, sweepDir: CAR_LIGHT.beaconDir, doorway: DOORWAY });
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec4 sweepAt;\nuniform vec3 sweepDir;\nuniform vec2 doorway;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        if (sweepAt.w > 0.0) {
          mat3 toWorld = transpose(mat3(viewMatrix));
          vec3 here = cameraPosition - toWorld * vViewPosition, way = sweepAt.xyz - here;
          if (here.x > ${f(door.x)} && way.x < 0.0) {
            // Hol metszi a lámpához vezető egyenes az ajtó síkját.
            vec3 gate = here + way * ((${f(door.x)} - here.x) / way.x);
            float inside = smoothstep(${f(Z0 - D.crack)}, ${f(Z0 - D.crack + D.soft)}, gate.z) * smoothstep(${f(Z1 + D.crack)}, ${f(Z1 + D.crack - D.soft)}, gate.z) * smoothstep(${f(TOP + D.crack)}, ${f(TOP + D.crack - D.soft)}, gate.y);
            float slit = 1.0 - smoothstep(${f(D.crack * 0.4)}, ${f(D.crack)}, min(min(abs(gate.z - ${f(Z0)}), abs(gate.z - ${f(Z1)})), abs(gate.y - ${f(TOP)})));
            float free = max(smoothstep(doorway.x - ${f(D.soft)}, doorway.x + ${f(D.soft)}, gate.z) * (1.0 - doorway.y), slit * doorway.y) * inside;
            float far = length(way.xz), beam = mix(smoothstep(${f(PLOW.beacon.edge)}, 1.0, dot(-way.xz / far, sweepDir.xz)), ${f(PLOW.beacon.still)}, sweepDir.y);
            totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.42, 0.04) * sweepAt.w * ${f(D.gain)} * free * beam * (0.25 + 0.75 * max(dot(toWorld * normal, normalize(way)), 0.0)) / (far * far + 12.0);
          }
        }`);
  };
  material.customProgramCacheKey = () => `door-light-${key}`;
  return material;
}

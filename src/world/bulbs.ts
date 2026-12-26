import { Color, type MeshStandardMaterial, Vector3 } from 'three';
import { LIGHTS } from '../config';

const { static: BULBS, tree, lamp, bulb: B } = LIGHTS;
interface Slot { position: { value: Vector3[] }; color: { value: Color[] } }
const colorOf = (l: { color?: number; intensity: number }) => new Color(l.color ?? lamp.color).multiplyScalar(l.intensity * B.strength);

/** Szobánként a mennyezeti izzó és a karácsonyfa. A szín és a hely közös a szoba minden anyagában. */
const rooms = new Map<string, Slot>(BULBS.map((b) => {
  const extra = b.room === tree.room ? tree : undefined;
  return [b.room, {
    position: { value: [new Vector3(b.x, b.y, b.z), extra ? new Vector3(extra.x, extra.y, extra.z) : new Vector3(b.x, b.y, b.z)] },
    color: { value: [new Color(0), extra ? colorOf(extra) : new Color(0)] },
  }];
}));

const full = BULBS.map((b) => ({ room: b.room, color: colorOf(b) }));

/** A felsorolt szobák izzója ég, `level` erősséggel. */
export function showBulbs(lit: ReadonlySet<string>, level = 1): void {
  for (const { room, color } of full) rooms.get(room)!.color.value[0]!.copy(color).multiplyScalar(lit.has(room) ? level : 0);
}

/** Az izzó közvetlen fénye egy tárgyon, árnyék nélkül. A valós idejű lámpás szobában nem kell. */
export function litByBulb(material: MeshStandardMaterial, room: string): void {
  const slot = rooms.get(room);
  if (!slot || material.userData['bulb'] === room) return;
  material.userData['bulb'] = room;
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms['bulbAt'] = slot.position;
    shader.uniforms['bulbColor'] = slot.color;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 bulbAt[2], bulbColor[2];\nvoid main() {')
      .replace('#include <lights_fragment_begin>', /* glsl */ `#include <lights_fragment_begin>
        for (int i = 0; i < 2; i++) {
          vec3 toBulb = (viewMatrix * vec4(bulbAt[i], 1.0)).xyz - geometryPosition;
          float reach = length(toBulb);
          IncidentLight bulb;
          bulb.direction = toBulb / reach;
          bulb.color = bulbColor[i] / max(reach * reach, ${(B.near ** 2).toFixed(3)});
          bulb.visible = true;
          RE_Direct(bulb, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
        }`);
  };
  material.customProgramCacheKey = () => `${key}|bulb`;
}

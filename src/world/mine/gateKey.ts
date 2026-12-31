import { type CanvasTexture, CylinderGeometry, TorusGeometry } from 'three';
import { TEXTS4 } from '../../story/chapter4/texts.hu';
import type { LoftKit } from '../decor/LoftKit';
import { signTexture } from './labels';

/** A táró rácsának nagy, öreg kulcsa a kampón, rajta piros biléta. Az origója a kampó; a −Z felé, a szobába néz. */
export function gateKeyParts(k: LoftKit): void {
  const RUST = 0x8d7358;
  k.at({ x: 0, z: 0, yaw: 0 });
  k.add('iron', new TorusGeometry(0.017, 0.0036, 8, 20).translate(0, -0.012, -0.008), RUST);
  k.add('iron', new CylinderGeometry(0.0042, 0.0042, 0.088, 10).translate(0, -0.073, -0.008), RUST);
  k.add('iron', new CylinderGeometry(0.0062, 0.0062, 0.006, 10).translate(0, -0.034, -0.008), RUST);
  k.box('iron', -0.021, -0.003, -0.115, -0.094, -0.0105, -0.0055, RUST);
  k.box('iron', -0.024, -0.017, -0.109, -0.1, -0.0105, -0.0055, 0x5e4c3a);
  // A biléta zsinóron lóg a kulcs előtt.
  k.bar('linen', [0.004, -0.024, -0.011], [0, -0.136, -0.012], 0.0016, 0.0016, 0xb8a884);
  k.box('gloss', -0.034, 0.034, -0.163, -0.133, -0.0128, -0.0104, 0x7c2a22);
}
export const keyTagTexture = (): CanvasTexture => signTexture(620, 260, '#d8cdb0', TEXTS4['key.label']!, 122);

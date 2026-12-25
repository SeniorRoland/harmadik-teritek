import { Effect } from 'postprocessing';
import { Uniform } from 'three';
import { FAMILY_PHOTO_ALIGN as F } from '../config';

/** A fénykép és a múlt közös tónusa: így illesztéskor a kettő egyforma. `rand` kell hozzá (a Three.js `common` része). */
export const SEPIA_GLSL = /* glsl */ `
vec3 sepia(vec3 c, vec2 seed, float amount) {
  vec3 old = vec3(dot(c, vec3(0.393, 0.769, 0.189)), dot(c, vec3(0.349, 0.686, 0.168)), dot(c, vec3(0.272, 0.534, 0.131)));
  vec3 toned = mix(c, old, ${F.sepia.toFixed(3)}) * vec3(${F.warmth.map((v) => v.toFixed(3)).join(', ')}) * (1.0 + ${F.grain.toFixed(3)} * (rand(seed) - 0.5));
  return mix(c, toned, amount);
}`;

/** Szemcsés, melegebb kép az 1994-es jelenethez. A tónusleképezés előtt fut. */
export class PastEffect extends Effect {
  constructor() {
    super('PastEffect', `uniform float amount;
${SEPIA_GLSL}
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  outputColor = vec4(sepia(inputColor.rgb, uv + fract(time), amount), inputColor.a);
}`, { uniforms: new Map([['amount', new Uniform(0)]]) });
  }

  set amount(value: number) { this.uniforms.get('amount')!.value = value; }
}

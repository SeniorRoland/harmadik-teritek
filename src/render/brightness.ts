import { Effect } from 'postprocessing';
import { Uniform } from 'three';
import { displayExponent } from '../core/Settings';

/** A játékos fényerő-beállítása, a tónusleképezés után. */
export class BrightnessEffect extends Effect {
  constructor() {
    super('BrightnessEffect', `uniform float exponent;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  outputColor = vec4(pow(max(inputColor.rgb, 0.0), vec3(exponent)), inputColor.a);
}`, { uniforms: new Map([['exponent', new Uniform(1)]]) });
  }

  set brightness(value: number) { this.uniforms.get('exponent')!.value = displayExponent(value); }
}

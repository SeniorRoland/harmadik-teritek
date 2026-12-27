import { type Camera, MathUtils, SpotLight, Vector3 } from 'three';
import { PHONE_LIGHT as P } from '../config';

const ahead = new Vector3(), side = new Vector3();

/** Dani telefonjának lámpája: hideg, keskeny, árnyékos fénykör. Kikapcsolva is a jelenetben marad, így nem kell új árnyaló. */
export class PhoneLight {
  readonly light = new SpotLight(P.color, 0, P.distance, MathUtils.degToRad(P.angleDeg), P.penumbra, 2);
  on = false;
  /** A kéz kicsit lemarad a tekintet mögött. */
  private readonly aim = new Vector3();
  private fresh = true;

  constructor() {
    const { light } = this;
    light.name = 'phone';
    light.castShadow = true;
    light.shadow.bias = -0.0006;
    light.shadow.normalBias = 0.02;
    light.shadow.camera.near = 0.12;
    light.shadow.autoUpdate = false;
  }

  /** `present`: a kamera Dani szemében van. */
  update(dt: number, camera: Camera, present: boolean): void {
    const { light } = this;
    camera.getWorldDirection(ahead);
    if (this.fresh) this.aim.copy(ahead);
    this.fresh = false;
    this.aim.lerp(ahead, 1 - Math.exp(-P.follow * dt)).normalize();
    side.set(1, 0, 0).applyQuaternion(camera.quaternion);
    light.position.copy(camera.position).addScaledVector(side, P.hand.right);
    light.position.y -= P.hand.down;
    light.target.position.copy(camera.position).addScaledVector(this.aim, P.reach);
    light.target.updateMatrixWorld();
    light.intensity = this.on && present ? P.intensity : 0;
  }

  get lit(): boolean { return this.light.intensity > 0; }
}

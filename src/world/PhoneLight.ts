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
  /** 0: Dani előre világít; 1: közelről egy apró tárgyra. */
  close = 0;
  /** 0: teljes fény; 1: olvasáshoz visszafogva. */
  soft = 0;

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
    const { light, close } = this;
    camera.getWorldDirection(ahead);
    // Aki hirtelen hátat fordít, annál a kéz nem marad a túloldalon.
    if (this.fresh || this.aim.dot(ahead) < 0) this.aim.copy(ahead);
    this.fresh = false;
    this.aim.lerp(ahead, 1 - Math.exp(-P.follow * dt)).normalize();
    side.set(1, 0, 0).applyQuaternion(camera.quaternion);
    light.position.copy(camera.position).addScaledVector(side, MathUtils.lerp(P.hand.right, P.close.right, close));
    light.position.y -= MathUtils.lerp(P.hand.down, P.close.down, close);
    light.target.position.copy(camera.position).addScaledVector(this.aim, MathUtils.lerp(P.reach, P.close.reach, close));
    light.target.updateMatrixWorld();
    light.intensity = this.on && present ? MathUtils.lerp(MathUtils.lerp(P.intensity, P.soft.intensity, this.soft), P.close.intensity, close) : 0;
  }

  get lit(): boolean { return this.light.intensity > 0; }
}

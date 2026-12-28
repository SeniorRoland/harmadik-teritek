import { Group, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { FALLEN_CHAIR as F } from '../config';
import { MODELS } from '../core/assetManifest';
import { CapsuleCollider } from '../player/CapsuleCollider';
import { boxesGeometry } from './boxes';
import { type PropBox, propBoxes } from './propLayout';

const AWAY = -50, place = new Matrix4();
const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), [W, H, D] = MODELS.diningChair.size;

/** Papa széke: feldőlve fekszik, aztán feláll, és az asztalhoz csúszik. A gyerekei az origóban álló székek. */
export class FallenChair {
  readonly object = new Group();
  /** A szék helye a saját rendszerében. */
  readonly box: PropBox = { model: 'diningChair', box: { x0: -W / 2, x1: W / 2, y0: 0, y1: H, z0: -D / 2, z1: D / 2 }, solid: true, yaw: 0 };
  /** Az ütköző csak Y körül fordulhat, ezért külön van a fekvő és az álló széké; amelyik nem kell, az a padló alá kerül. */
  private readonly flat: CapsuleCollider;
  private readonly tall = new CapsuleCollider(boxesGeometry([this.box.box]));
  readonly colliders: readonly CapsuleCollider[];
  /** 0: fekszik, 1: a helyén áll. */
  private stage = 0;
  private rising = false;
  private readonly lying: { at: Vector3; turn: Quaternion };
  private readonly standing = new Quaternion().setFromAxisAngle(Y, MathUtils.degToRad(F.yaw));

  constructor() {
    const { box: b, yaw } = propBoxes().find((p) => p.lying)!;
    const turn = new Quaternion().setFromAxisAngle(Z, Math.PI / 2).multiply(new Quaternion().setFromAxisAngle(Y, MathUtils.degToRad(yaw)));
    this.lying = { turn, at: new Vector3(0, -H / 2, 0).applyQuaternion(turn).add(new Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2)) };
    this.flat = new CapsuleCollider(boxesGeometry([b]));
    this.colliders = [this.flat, this.tall];
    this.object.name = 'fallenChair';
    this.pose();
  }

  /** Már nem fekszik. */
  get up(): boolean { return this.rising || this.stage > 0; }

  raise(): void { this.rising = this.stage < 1; }

  /** Azonnal a megadott állásban; betöltéskor, és ha senki sem látja. */
  set(up: boolean): void { this.stage = up ? 1 : 0; this.rising = false; this.pose(); }

  /** Igaz, ha mozdult. */
  update(dt: number): boolean {
    if (!this.rising) return false;
    this.stage = Math.min(1, this.stage + dt / F.time);
    this.rising = this.stage < 1;
    this.pose();
    return true;
  }

  private pose(): void {
    const { object, lying, stage } = this, t = MathUtils.smoothstep(stage, 0, F.upright);
    object.quaternion.slerpQuaternions(lying.turn, this.standing, t);
    let x: number = F.slide[0].x, z: number = F.slide[0].z;
    for (let i = 1; i < F.slide.length; i++) {
      const a = F.slide[i - 1]!, b = F.slide[i]!, k = MathUtils.smoothstep(stage, a.t, b.t);
      if (stage >= a.t) { x = MathUtils.lerp(a.x, b.x, k); z = MathUtils.lerp(a.z, b.z, k); }
    }
    object.position.set(MathUtils.lerp(lying.at.x, x, t), MathUtils.lerp(lying.at.y, 0, t), MathUtils.lerp(lying.at.z, z, t));
    object.updateMatrixWorld(true);
    this.flat.setTransform(t < 1 ? place.identity() : place.makeTranslation(0, AWAY, 0));
    this.tall.setTransform(t < 1 ? place.makeTranslation(0, AWAY, 0) : object.matrixWorld);
  }
}

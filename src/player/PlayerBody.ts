import { Bone, Euler, Group, MathUtils, Matrix4, Mesh, type MeshStandardMaterial, type Object3D, Quaternion, Vector3 } from 'three';
import { BODY as B, PLAYER } from '../config';
import { floorHeight } from '../world/layout';
import { createSoftShadow, type Probes, RoomLight } from '../world/characters/roomLight';
import { turnBetween } from '../world/characters/walk';
import { type Foot, Gait } from './gait';
import type { PlayerController } from './PlayerController';

type LegBone = 'Thigh' | 'Calf' | 'Foot';
/** Egy csont, és amerre nyugalomban áll: a cél irányba ehhez képest fordítjuk. */
interface Joint { bone: Bone; rest: Quaternion; length: number }
interface Leg { foot: Foot; thigh: Joint; calf: Joint; ankle: Joint }

const UP = new Vector3(0, 1, 0), AHEAD = new Vector3(0, 0, 1), SIDE = new Vector3(1, 0, 0);
const hip = new Vector3(), ankle = new Vector3(), knee = new Vector3(), down = new Vector3(), pole = new Vector3(), offset = new Vector3();
const ax = new Vector3(), ay = new Vector3(), az = new Vector3(), frame = new Matrix4();
const turn = new Quaternion(), parent = new Quaternion(), tilt = new Euler(0, 0, 0, 'YXZ');

/** Az az elfordulás, amely a −Y tengelyt a `dir`, a +Z-t nagyjából a `front` felé viszi. */
function facing(dir: Vector3, front: Vector3, out: Quaternion): Quaternion {
  ay.copy(dir).negate().normalize();
  ax.crossVectors(ay, front).normalize();
  az.crossVectors(ax, ay);
  return out.setFromRotationMatrix(frame.makeBasis(ax, ay, az));
}

/** Dani teste belső nézetben. A szeme a kamerában van, a talpa a `Gait` szerint a földön, a térde a kettőből adódik. */
export class PlayerBody {
  readonly object = new Group();
  readonly gait = new Gait();
  private readonly figure = new Group();
  private readonly shadow = createSoftShadow();
  private legs: Leg[] = [];
  private sink = 0;
  /** A szint, amelyen jár. */
  private level = 0;
  private readonly coat: Object3D[] = [];
  private light: RoomLight | undefined;

  constructor() {
    this.object.name = 'playerBody';
    this.object.add(this.figure, this.shadow);
    this.figure.rotation.order = 'YXZ';
  }

  get ready(): boolean { return this.legs.length > 0; }

  attach(model: Object3D): void {
    const bones = new Map<string, Bone>(), materials: MeshStandardMaterial[] = [];
    model.traverse((o) => {
      if (o instanceof Bone) bones.set(o.name.replace(/^Bip01_/, ''), o);
      // Fej nélküli árnyékot nem vethet, és a kamera mindig benne van a befoglalójában.
      if (o instanceof Mesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; materials.push(o.material as MeshStandardMaterial); if (o.name.startsWith('coat')) this.coat.push(o); }
    });
    this.figure.add(model);
    model.updateMatrixWorld(true);
    const bone = (name: string): Bone => {
      const found = bones.get(name);
      if (!found) throw new Error(`Hiányzó csont: ${name}`);
      return found;
    };
    const joint = (side: 'L' | 'R', name: LegBone, next?: LegBone): Joint => {
      const b = bone(`${side}_${name}`);
      b.getWorldPosition(hip);
      // A lábfejnél a nyugalmi irány maga az alapállás.
      if (next) bone(`${side}_${next}`).getWorldPosition(ankle); else ankle.copy(hip).sub(UP);
      down.subVectors(ankle, hip);
      const length = down.length();
      return { bone: b, rest: facing(down, AHEAD, new Quaternion()).invert().multiply(b.getWorldQuaternion(turn)), length };
    };
    this.legs = this.gait.feet.map((foot) => {
      const side = foot.side === 1 ? 'R' : 'L';
      return { foot, thigh: joint(side, 'Thigh', 'Calf'), calf: joint(side, 'Calf', 'Foot'), ankle: joint(side, 'Foot') };
    });
    for (const [name, side] of [['R_UpperArm', 1], ['L_UpperArm', -1]] as const) {
      const b = bone(name), rest = b.getWorldQuaternion(new Quaternion());
      this.setWorld(b, turn.setFromAxisAngle(SIDE, B.arm.back).multiply(parent.setFromAxisAngle(AHEAD, side * B.arm.down)).multiply(rest));
    }
    this.light = new RoomLight(materials);
  }

  wearCoat(on: boolean): void { for (const o of this.coat) o.visible = on; }

  /** A kamera beállítása után hívd. */
  update(dt: number, player: PlayerController, eye: Vector3, yaw: number, pitch: number, probes: Probes, lit: ReadonlySet<string>): void {
    if (!this.ready) return;
    const { position: p, velocity: v, strides, strideLength } = player, { gait, figure } = this;
    this.level = p.y;
    gait.update({ x: p.x, z: p.z, vx: v.x, vz: v.z, strides, strideLength, yaw, dt });

    // Guggolva előredől, lenézve a feje a melle elé kerül: ettől látszik a lába.
    const crouched = MathUtils.clamp((p.y + PLAYER.eyeHeight - eye.y) / (PLAYER.eyeHeight - PLAYER.crouchEyeHeight), 0, 1);
    const lookDown = MathUtils.smoothstep(-pitch, 0, Math.PI / 2);
    figure.rotation.set(crouched * B.crouchLean + lookDown * B.lookLean, yaw + turnBetween(yaw, gait.hipYaw) * B.torsoTurn + Math.PI, 0);
    offset.set(0, B.eye.y, B.eye.z + lookDown * B.lookAhead).applyEuler(figure.rotation);
    figure.position.copy(eye).sub(offset);
    figure.position.y -= B.bend;
    this.object.updateMatrixWorld(true);
    // A csípő annyit süllyed, hogy a földön lévő talp a hosszú lépésnél is elérje a talajt.
    let need = 0;
    for (const leg of this.legs) if (leg.foot.mode === 'planted') need = Math.max(need, this.shortage(leg));
    this.sink = MathUtils.damp(this.sink, Math.min(B.maxSink, need), B.sinkRate, dt);
    figure.position.y -= this.sink;
    this.object.updateMatrixWorld(true);
    for (const leg of this.legs) this.reach(leg);

    this.shadow.position.set(p.x, floorHeight(p.x, p.z, p.y) + 0.004, p.z);
    this.light!.update(dt, p.x, p.y, p.z, probes, lit);
  }

  /** A boka helye: a talp az elejére támaszkodva gördül, a boka a sarokkal együtt emelkedik. */
  private placeAnkle(foot: Foot): void {
    pole.set(-Math.sin(foot.yaw), 0, -Math.cos(foot.yaw));
    const cos = Math.cos(foot.pitch), sin = Math.sin(foot.pitch), back = B.ankle.toBall * cos - B.ankle.height * sin, high = B.ankle.height * cos + B.ankle.toBall * Math.max(0, sin);
    ankle.set(foot.x, floorHeight(foot.x, foot.z, this.level) + foot.lift + high, foot.z).addScaledVector(pole, B.ankle.ball - back);
  }

  private shortage({ foot, thigh, calf }: Leg): number {
    thigh.bone.getWorldPosition(hip);
    this.placeAnkle(foot);
    const long = (thigh.length + calf.length) * 0.999, flat = Math.hypot(ankle.x - hip.x, ankle.z - hip.z);
    return hip.y - ankle.y - Math.sqrt(Math.max(0, long * long - flat * flat));
  }

  /** Két csontból álló láb: a térd ott van, ahol a comb és a lábszár hossza összeér. */
  private reach({ foot, thigh, calf, ankle: end }: Leg): void {
    thigh.bone.getWorldPosition(hip);
    this.placeAnkle(foot);
    down.subVectors(ankle, hip);
    const reach = Math.min(down.length(), (thigh.length + calf.length) * 0.999), a = thigh.length, b = calf.length;
    down.normalize();
    ankle.copy(hip).addScaledVector(down, reach);
    const along = (a * a - b * b + reach * reach) / (2 * reach), out = Math.sqrt(Math.max(0, a * a - along * along));
    offset.copy(pole).addScaledVector(down, -pole.dot(down)).normalize();
    knee.copy(hip).addScaledVector(down, along).addScaledVector(offset, out);
    this.aim(thigh, offset.subVectors(knee, hip));
    this.aim(calf, offset.subVectors(ankle, knee));
    turn.setFromEuler(tilt.set(foot.pitch, foot.yaw + Math.PI, 0)).multiply(end.rest);
    this.setWorld(end.bone, turn);
  }

  private aim(joint: Joint, dir: Vector3): void {
    facing(dir, pole, turn).multiply(joint.rest);
    this.setWorld(joint.bone, turn);
  }

  private setWorld(bone: Bone, world: Quaternion): void {
    bone.parent!.getWorldQuaternion(parent);
    bone.quaternion.copy(parent.invert()).multiply(world);
    bone.updateWorldMatrix(false, true);
  }
}

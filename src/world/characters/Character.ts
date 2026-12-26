import {
  AnimationMixer, type AnimationAction, type AnimationClip, Bone, CanvasTexture, Group, LoopOnce, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  type Object3D, PlaneGeometry, Quaternion, SkinnedMesh, Sphere, type Texture, Vector3,
} from 'three';
import { CHARACTER as C, LIGHTS, PROBES, SNOW_ON_CLOTHES } from '../../config';
import { mouthAt, syllables, type Syllable } from '../../audio/mumble';
import { type BulbSlot, copyBulb, createBulbSlot, litByBulbAt } from '../bulbs';
import { floorHeight } from '../layout';
import { OUTSIDE, roomAt } from '../rooms';
import { CarbideLamp } from './CarbideLamp';
import { markSnowPlaces, snowAfter, snowy } from './snow';
import { createWalk, type Gaze, gazeAt, type Point, stepWalk, turnBetween, type Walk } from './walk';

export const CLIPS = ['idle', 'look', 'talk', 'talkCalm', 'walk'] as const;
export type ClipId = (typeof CLIPS)[number];
type BoneId = 'spine' | 'chest' | 'neck' | 'head' | 'eyeR' | 'eyeL' | 'jaw' | 'lidR' | 'lidL' | 'collar' | 'arm' | 'forearm' | 'hand' | 'footL' | 'footR';
const BONES: Readonly<Record<BoneId, string>> = {
  spine: 'Spine1', chest: 'Spine2', neck: 'Neck', head: 'Head', eyeR: 'REye', eyeL: 'LEye', jaw: 'MJaw', lidR: 'REyeBlinkTop', lidL: 'LEyeBlinkTop',
  collar: 'R_Clavicle', arm: 'R_UpperArm', forearm: 'R_Forearm', hand: 'R_Hand', footL: 'L_Foot', footR: 'R_Foot',
};

const UP = new Vector3(0, 1, 0), RIGHT = new Vector3(), at = new Vector3(), other = new Vector3(), turn = new Quaternion(), parent = new Quaternion();

/** Élő szereplő: mozgások, tekintet, pislogás, száj, a helyiség fénye, és a kezében a lámpa. */
export class Character {
  readonly object = new Group();
  readonly walk: Walk = createWalk(0, 0, 0);
  readonly lamp = new CarbideLamp();
  /** Ide néz; `undefined`: maga elé. */
  lookAt: { x: number; y: number; z: number } | undefined;
  /** Mennyire emeli maga elé a lámpát, 0..1. */
  lampRaise = 0;
  /** A szemének helye a világban. */
  readonly eye = new Vector3();
  /** A megtett lépések: a hang és a lábnyom követi. */
  strides = 0;
  private readonly mixer: AnimationMixer;
  private readonly actions = {} as Record<ClipId, AnimationAction>;
  /** A mozgások átúsztatásának állása, 0..1. */
  private readonly blend: Record<ClipId, number> = { idle: 1, look: 0, talk: 0, talkCalm: 0, walk: 0 };
  private readonly bones = {} as Record<BoneId, Bone>;
  private readonly fingers: Bone[] = [];
  /** A lámpát tartó kar nyugalmi állása: beszéd közben ezzel a kézzel nem gesztikulál. */
  private readonly rest: [Bone, Quaternion][] = [];
  /** A felvett mozgás szerinti állás. A keverő csak a változást írja ki, ezért a ráadott fordulatokat minden képkockában vissza kell venni. */
  private readonly posed: [Bone, Quaternion][] = [];
  private readonly materials: MeshStandardMaterial[] = [];
  private readonly bulb: BulbSlot = createBulbSlot();
  private readonly snowAmount = { value: 0 };
  private readonly shadow: Mesh<PlaneGeometry, MeshBasicMaterial>;
  /** Merre néz a fej a saját rendszerében. */
  private readonly forward = new Vector3();
  private hold = 0;
  private readonly gaze: Gaze = { yaw: 0, pitch: 0 };
  private readonly wanted: Gaze = { yaw: 0, pitch: 0 };
  private bulbLevel = 0;
  private raised = 0;
  private speech: { list: Syllable[]; time: number; end: number } | undefined;
  private mouth = 0;
  private gesture: ClipId = 'talkCalm';
  private untilBlink = 2;
  private blink = 0;
  private untilLook: number = C.lookEvery;
  private height = 0;

  constructor(model: Object3D, clips: readonly AnimationClip[]) {
    this.object.name = 'character';
    this.object.add(model);
    model.updateMatrixWorld(true);
    const known = new Map<string, Bone>();
    model.traverse((o) => {
      if (o instanceof Bone) known.set(o.name.replace(/^Bip01_/, ''), o);
      if (!(o instanceof SkinnedMesh)) return;
      o.castShadow = o.receiveShadow = true;
      o.boundingSphere = new Sphere(new Vector3(0, 0.95, 0), 1.3);
      const m = o.material as MeshStandardMaterial;
      if (m.name === 'lashes') { m.transparent = true; m.depthWrite = false; o.castShadow = false; }
      const snows = (SNOW_ON_CLOTHES.materials as readonly string[]).includes(m.name);
      if (snows) markSnowPlaces(o);
      if (this.materials.includes(m)) return;
      this.materials.push(m);
      if (snows) snowy(m, this.snowAmount);
    });
    for (const [id, name] of Object.entries(BONES) as [BoneId, string][]) {
      const bone = known.get(name);
      if (!bone) throw new Error(`Hiányzó csont: ${name}`);
      this.bones[id] = bone;
    }
    for (const [name, bone] of known) if (/^R_Finger[1-4]/.test(name)) this.fingers.push(bone);
    this.materials.push(this.lamp.metal);
    for (const m of this.materials) litByBulbAt(m, this.bulb);

    // Alapállásban az arc +Z felé néz.
    model.updateMatrixWorld(true);
    this.forward.set(0, 0, 1).applyQuaternion(this.bones.head.getWorldQuaternion(turn).invert());
    this.mixer = new AnimationMixer(model);
    for (const id of CLIPS) {
      const clip = clips.find((c) => c.name === id);
      if (!clip) throw new Error(`Hiányzó mozgás: ${id}`);
      const action = this.actions[id] = this.mixer.clipAction(clip);
      if (id === 'look') { action.setLoop(LoopOnce, 1).clampWhenFinished = true; action.setEffectiveWeight(0); } else action.play().setEffectiveWeight(id === 'idle' ? 1 : 0);
    }
    this.mixer.update(0);
    for (const bone of [this.bones.collar, this.bones.arm, this.bones.forearm, this.bones.hand, ...this.fingers]) this.rest.push([bone, bone.quaternion.clone()]);
    for (const bone of new Set([...Object.values(this.bones), ...this.fingers])) this.posed.push([bone, bone.quaternion.clone()]);
    this.shadow = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: softSpot(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.shadow.scale.set(C.shadow.size, 1, C.shadow.size);
    this.object.add(this.shadow, this.lamp.object);
  }

  get speaking(): boolean { return this.speech !== undefined; }

  /** Mennyire havas a ruhája, 0..1. */
  get snow(): number { return this.snowAmount.value; }

  /** Kintre havasan érkezik, bentre szárazon. */
  place(x: number, z: number, yaw: number): void {
    this.snowAmount.value = roomAt(x, z) === OUTSIDE ? SNOW_ON_CLOTHES.arrived : 0;
    Object.assign(this.walk, createWalk(x, z, yaw));
    this.height = floorHeight(x, z);
  }

  go(...path: Point[]): void { this.walk.path = path; }

  /** A szája és a gesztusai a szöveg ritmusát követik. Üres szövegre elhallgat. */
  speak(text: string, pace: number): void {
    const list = syllables(text, pace), last = list.at(-1);
    this.speech = last && { list, time: 0, end: last.start + last.length };
    if (last) this.gesture = this.gesture === 'talk' ? 'talkCalm' : 'talk';
  }

  update(dt: number, player: Point, probes: ReadonlyMap<string, { on: Texture; off: Texture }>, lit: ReadonlySet<string>): void {
    const { walk } = this, { x, z } = walk;
    stepWalk(walk, dt, player, this.lookAt);
    const moved = Math.hypot(walk.x - x, walk.z - z);
    this.strides += moved / C.stride;
    this.snowAmount.value = snowAfter(this.snowAmount.value, roomAt(walk.x, walk.z) === OUTSIDE, dt);
    // A lépcsőn nem ugrik, hanem lép.
    this.height = MathUtils.damp(this.height, floorHeight(walk.x, walk.z), C.stepRate, dt);
    this.object.position.set(walk.x, this.height, walk.z);
    this.object.rotation.y = walk.yaw;
    this.animate(dt);
    this.object.updateMatrixWorld(true);
    this.pose(dt);
    this.light(dt, probes, lit);
  }

  /** Méréshez: a legnagyobb rándulás milliméterben, 60 képkocka/mp mellett. */
  shake(seconds: number, player: Point, probes: ReadonlyMap<string, { on: Texture; off: Texture }>, lit: ReadonlySet<string>): number {
    const parts = [this.bones.head, this.bones.hand, this.bones.footL, this.bones.footR];
    const past = parts.map(() => [new Vector3(), new Vector3()] as const);
    let worst = 0;
    for (let i = 0; i < seconds * 60; i++) {
      this.update(1 / 60, player, probes, lit);
      parts.forEach((bone, k) => {
        const [before, last] = past[k]!;
        bone.getWorldPosition(at);
        if (i > 1) worst = Math.max(worst, before.addScaledVector(last, -2).add(at).length() * 1000);
        before.copy(last);
        last.copy(at);
      });
    }
    return worst;
  }

  private animate(dt: number): void {
    if (this.speech && (this.speech.time += dt) > this.speech.end) this.speech = undefined;
    const { walk, actions } = this, moving = Math.min(1, walk.speed / (C.speed * 0.6)), step = Math.max(moving, walk.turning * C.turnStep);
    this.untilLook -= dt;
    if (this.untilLook < 0 && step === 0 && !this.speech) {
      this.untilLook = C.lookEvery * (0.7 + 0.6 * Math.random());
      actions.look.reset().play().setEffectiveWeight(0);
    }
    const talk = this.speech ? 1 - moving : 0;
    const wish: Record<ClipId, number> = { idle: 0, look: actions.look.isRunning() && !this.speech && actions.look.time < actions.look.getClip().duration - C.fade ? 1 - step : 0, talk: 0, talkCalm: 0, walk: step };
    wish[this.gesture] = talk * (1 - step);
    let sum = 0;
    for (const id of CLIPS) if (id !== 'idle') {
      // Lassan indul és lassan áll meg, különben váltáskor megrándulna.
      const step = dt / C.fade, blend = this.blend[id] += MathUtils.clamp(wish[id] - this.blend[id], -step, step), weight = MathUtils.smootherstep(blend, 0, 1);
      actions[id].setEffectiveWeight(weight);
      sum += weight;
    }
    actions.idle.setEffectiveWeight(Math.max(0.001, 1 - sum));
    actions.walk.setEffectiveTimeScale(walk.speed > 0.05 ? walk.speed / C.clipSpeed : C.turnPace);
    for (const [bone, base] of this.posed) bone.quaternion.copy(base);
    this.mixer.update(dt);
    for (const [bone, base] of this.posed) base.copy(bone.quaternion);
  }

  /** A mozgás fölött: hajlott hát, a lámpát tartó kar, tekintet, pislogás, száj. */
  private pose(dt: number): void {
    const b = this.bones, { yaw } = this.walk;
    RIGHT.set(-Math.cos(yaw), 0, Math.sin(yaw));
    this.raised = MathUtils.damp(this.raised, this.lampRaise, C.raiseRate, dt);
    for (const [bone, calm] of this.rest) bone.quaternion.slerp(calm, this.fingers.includes(bone) ? 1 : C.armCalm);
    b.collar.updateWorldMatrix(false, true);
    this.rotate(b.spine, RIGHT, -C.stoop);
    this.rotate(b.arm, RIGHT, MathUtils.lerp(C.arm.carry[0], C.arm.raised[0], this.raised));
    this.rotate(b.forearm, RIGHT, MathUtils.lerp(C.arm.carry[1], C.arm.raised[1], this.raised));
    this.rotate(b.hand, RIGHT, MathUtils.lerp(C.arm.carry[2], C.arm.raised[2], this.raised));
    for (const f of this.fingers) f.rotateZ(C.curl);

    b.head.getWorldPosition(at);
    at.y += C.eyeAbove;
    this.eye.copy(at);
    if (this.lookAt) gazeAt(yaw, at, this.lookAt, this.wanted); else this.wanted.yaw = this.wanted.pitch = 0;
    this.gaze.yaw = MathUtils.damp(this.gaze.yaw, this.wanted.yaw, C.gazeRate, dt);
    this.gaze.pitch = MathUtils.damp(this.gaze.pitch, this.wanted.pitch, C.gazeRate, dt);
    // A felvett mozgás is forgatja a fejet: a hiányzó részt adjuk hozzá, így tényleg a játékosra néz.
    this.hold = MathUtils.damp(this.hold, this.lookAt ? C.gazeHold : 0, C.gazeRate, dt);
    other.copy(this.forward).applyQuaternion(b.head.getWorldQuaternion(turn));
    const dy = turnBetween(Math.atan2(other.x, other.z), yaw + this.gaze.yaw) * this.hold, dp = (this.gaze.pitch - Math.asin(MathUtils.clamp(other.y, -1, 1))) * this.hold + C.stoop * (1 - this.hold);
    for (const [bone, share] of [[b.neck, 0.4], [b.head, 0.6]] as const) {
      this.rotate(bone, UP, dy * share);
      this.rotate(bone, RIGHT, dp * share);
    }
    // A szem megelőzi a fejet.
    const ey = MathUtils.clamp(this.wanted.yaw - this.gaze.yaw, -C.eyeTurn, C.eyeTurn), ep = MathUtils.clamp(this.wanted.pitch - this.gaze.pitch, -C.eyeTurn, C.eyeTurn);
    for (const eye of [b.eyeL, b.eyeR]) { this.rotate(eye, UP, ey); this.rotate(eye, RIGHT, ep); }

    if ((this.untilBlink -= dt) < 0) { this.untilBlink = C.blink.every[0] + Math.random() * (C.blink.every[1] - C.blink.every[0]); this.blink = C.blink.time; }
    this.blink = Math.max(0, this.blink - dt);
    const shut = this.blink > 0 ? Math.sin((this.blink / C.blink.time) * Math.PI) : 0;
    if (shut > 0) for (const lid of [b.lidL, b.lidR]) this.rotate(lid, RIGHT, -C.blink.angle * shut);
    this.mouth = MathUtils.damp(this.mouth, this.speech ? mouthAt(this.speech.list, this.speech.time) : 0, C.mouthRate, dt);
    this.rotate(b.jaw, RIGHT, -C.jaw * this.mouth);

    // A lámpa a kézben függőlegesen lóg.
    b.hand.updateWorldMatrix(true, false);
    this.lamp.object.position.copy(at.set(...C.grip).applyMatrix4(b.hand.matrixWorld));
    this.object.worldToLocal(this.lamp.object.position);
    this.lamp.object.rotation.set(Math.sin(this.actions.walk.time * 8.6) * 0.07 * Math.min(1, this.walk.speed), 0, 0);
    this.lamp.update(dt);

    b.footL.getWorldPosition(at);
    b.footR.getWorldPosition(other);
    at.add(other).multiplyScalar(0.5);
    this.shadow.position.copy(this.object.worldToLocal(at)).setY(floorHeight(this.walk.x, this.walk.z) - this.height + 0.004);
  }

  /** A csontot a világ egy tengelye körül fordítja el, a gyerekeivel együtt. */
  private rotate(bone: Bone, axis: Vector3, angle: number): void {
    if (angle === 0) return;
    bone.parent!.getWorldQuaternion(parent);
    turn.setFromAxisAngle(axis, angle);
    bone.quaternion.premultiply(parent).premultiply(turn).premultiply(parent.invert());
    bone.updateWorldMatrix(false, true);
  }

  /** Annak a helyiségnek a fényét kapja, amelyikben áll. A küszöb előtt még az előszoba izzója világítja. */
  private light(dt: number, probes: ReadonlyMap<string, { on: Texture; off: Texture }>, lit: ReadonlySet<string>): void {
    const room = roomAt(this.walk.x, this.walk.z), at = probes.get(room);
    if (at) {
      const map = lit.has(room) ? at.on : at.off, intensity = room === OUTSIDE ? C.outsideLight : room === LIGHTS.lamp.room ? PROBES.propIntensity : PROBES.ceilingLampIntensity;
      for (const m of this.materials) {
        m.envMapIntensity = m.envMap ? MathUtils.damp(m.envMapIntensity, intensity, C.lightRate, dt) : intensity;
        if (m.envMap === map) continue;
        if (!m.envMap) m.needsUpdate = true;
        m.envMap = map;
      }
    }
    this.bulbLevel = MathUtils.damp(this.bulbLevel, room === OUTSIDE ? C.doorstepLight : 1, C.lightRate, dt);
    copyBulb(this.bulb, room === OUTSIDE ? 'hall' : room, this.bulbLevel);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.object.traverse((o) => { if (o instanceof SkinnedMesh) { o.geometry.dispose(); o.skeleton.dispose(); } });
    for (const m of this.materials) { m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); }
    this.shadow.geometry.dispose();
    this.shadow.material.map?.dispose();
    this.shadow.material.dispose();
    this.lamp.dispose();
  }
}

/** Puha sötét folt a láb alá: a mennyezeti izzóknak nincs valódi árnyéka. */
function softSpot(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!, g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [stop, alpha] of [[0, 1], [0.35, 0.72], [0.7, 0.2], [1, 0]] as const) g.addColorStop(stop, `rgba(0,0,0,${alpha * C.shadow.strength})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

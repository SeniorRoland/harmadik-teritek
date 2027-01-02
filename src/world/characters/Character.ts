import {
  AnimationMixer, type AnimationAction, type AnimationClip, Bone, Group, LoopOnce, MathUtils, type Mesh, type MeshBasicMaterial, type MeshStandardMaterial,
  type Object3D, type PlaneGeometry, Quaternion, SkinnedMesh, Sphere, Vector3,
} from 'three';
import { CHARACTER as C, FIGURES, SNOW_ON_CLOTHES } from '../../config';
import { mouthAt, syllables, type Syllable } from '../../audio/mumble';
import { floorHeight } from '../layout';
import { OUTSIDE, roomAt } from '../rooms';
import { CarbideLamp } from './CarbideLamp';
import { createSoftShadow, type Probes, RoomLight } from './roomLight';
import { markSnowPlaces, snowAfter, snowy } from './snow';
import { createWalk, type Gaze, gazeAt, type Point, stepWalk, turnBetween, type Walk } from './walk';

export const CLIPS = ['idle', 'look', 'talk', 'talkCalm', 'walk'] as const;
/** Aki nem beszél, annak ezek nélkül is megvan mindene. */
const SPEECH: readonly string[] = ['talk', 'talkCalm'];
export type FigureId = keyof typeof FIGURES;
/** Ami csak egyik-másik alaknak van meg: futás, illetve kiszállás az autóból (visszafelé beszállás). */
export const EXTRA_CLIPS = ['run', 'exit'] as const;
export type ClipId = (typeof CLIPS)[number] | (typeof EXTRA_CLIPS)[number];
/** Ül vagy épp ki-beszáll: az autó helye és iránya, és a kiszállás hányadik másodpercénél tart. */
export interface Ride { x: number; y: number; z: number; yaw: number; time: number }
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
  readonly lamp: CarbideLamp | undefined;
  /** Ide néz; `undefined`: maga elé. */
  lookAt: { x: number; y: number; z: number } | undefined;
  /** Mennyire emeli maga elé a lámpát, 0..1. */
  lampRaise = 0;
  /** 0..1: a másik szeme elé tartja. */
  dazzle = 0;
  /** Ennyivel áll odébb attól, ahol jár: a létrán, a padlás nyílásában. */
  readonly offset = new Vector3();
  /** Mennyivel hajol előre, radiánban. */
  bow = 0;
  /** A szemének helye a világban. */
  readonly eye = new Vector3();
  /** A megtett lépések: a hang és a lábnyom követi. */
  strides = 0;
  private readonly mixer: AnimationMixer;
  private readonly actions = {} as Record<'idle' | 'look' | 'walk', AnimationAction> & Partial<Record<ClipId, AnimationAction>>;
  /** A mozgások átúsztatásának állása, 0..1. */
  private readonly blend: Record<ClipId, number> = { idle: 1, look: 0, talk: 0, talkCalm: 0, walk: 0, run: 0, exit: 0 };
  private readonly bones = {} as Record<BoneId, Bone>;
  private readonly fingers: Bone[] = [];
  /** A lámpát tartó kar nyugalmi állása: beszéd közben ezzel a kézzel nem gesztikulál. */
  private readonly rest: [Bone, Quaternion][] = [];
  /** A felvett mozgás szerinti állás. A keverő csak a változást írja ki, ezért a ráadott fordulatokat minden képkockában vissza kell venni. */
  private readonly posed: [Bone, Quaternion][] = [];
  private readonly materials: MeshStandardMaterial[] = [];
  private readonly light: RoomLight;
  private readonly snowAmount = { value: 0 };
  private readonly shadow: Mesh<PlaneGeometry, MeshBasicMaterial>;
  /** Merre néz a fej a saját rendszerében. */
  private readonly forward = new Vector3();
  private hold = 0;
  private readonly gaze: Gaze = { yaw: 0, pitch: 0 };
  private readonly wanted: Gaze = { yaw: 0, pitch: 0 };
  private raised = 0;
  private thrust = 0;
  private bent = 0;
  private speech: { list: Syllable[]; time: number; end: number } | undefined;
  private mouth = 0;
  private gesture: ClipId = 'talkCalm';
  private untilBlink = 2;
  private blink = 0;
  private untilLook: number = C.lookEvery;
  private height = 0;
  /** Autóban ül: ilyenkor a kiszállás mozdulata tartja, nem a járás. */
  private ride: Ride | undefined;

  constructor(model: Object3D, clips: readonly AnimationClip[], private readonly self: (typeof FIGURES)[FigureId] = FIGURES.marci) {
    this.walk.pace = self.pace;
    if (self.lamp) this.lamp = new CarbideLamp();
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
    if (this.lamp) this.materials.push(this.lamp.metal);
    this.light = new RoomLight(this.materials);

    // Alapállásban az arc +Z felé néz.
    model.updateMatrixWorld(true);
    this.forward.set(0, 0, 1).applyQuaternion(this.bones.head.getWorldQuaternion(turn).invert());
    this.mixer = new AnimationMixer(model);
    for (const id of CLIPS) {
      const clip = clips.find((c) => c.name === id);
      if (!clip && SPEECH.includes(id)) continue;
      if (!clip) throw new Error(`Hiányzó mozgás: ${id}`);
      const action = this.actions[id] = this.mixer.clipAction(clip);
      if (id === 'look') { action.setLoop(LoopOnce, 1).clampWhenFinished = true; action.setEffectiveWeight(0); } else action.play().setEffectiveWeight(id === 'idle' ? 1 : 0);
    }
    for (const id of EXTRA_CLIPS) {
      const clip = clips.find((c) => c.name === id);
      if (clip) (this.actions[id] = this.mixer.clipAction(clip)).play().setEffectiveWeight(0);
    }
    if (this.actions.exit) this.actions.exit.paused = true;
    this.mixer.update(0);
    if (this.lamp) for (const bone of [this.bones.collar, this.bones.arm, this.bones.forearm, this.bones.hand, ...this.fingers]) this.rest.push([bone, bone.quaternion.clone()]);
    for (const bone of new Set([...Object.values(this.bones), ...this.fingers])) this.posed.push([bone, bone.quaternion.clone()]);
    this.shadow = createSoftShadow();
    this.object.add(this.shadow);
    if (this.lamp) this.object.add(this.lamp.object);
  }

  get speaking(): boolean { return this.speech !== undefined; }

  /** Kint mennyire látszik a lámpája nélkül, 0..1. */
  set dim(share: number) { this.light.dim = share; }

  /** Közeli kis fény az arcán. */
  get glow(): RoomLight['glow'] { return this.light.glow; }

  /** Mennyire havas a ruhája, 0..1. */
  get snow(): number { return this.snowAmount.value; }

  /** Kintre havasan érkezik, bentre szárazon. */
  place(x: number, z: number, yaw: number): void {
    this.snowAmount.value = roomAt(x, z) === OUTSIDE ? SNOW_ON_CLOTHES.arrived : 0;
    this.ride = undefined;
    Object.assign(this.walk, createWalk(x, z, yaw), { pace: this.self.pace, haste: undefined });
    this.height = floorHeight(x, z);
  }

  /** Az autóban ül, vagy `time` másodpercnél tart a kiszállásban. */
  sit(ride: Ride): void {
    if (!this.ride) this.snowAmount.value = 0;
    this.ride = ride;
    Object.assign(this.walk, createWalk(ride.x, ride.z, ride.yaw));
  }

  /** Kiszállt, a mozdulat végén áll a hóban: innen a saját lábán megy tovább. */
  stand(x: number, z: number, yaw: number): void {
    const snow = this.snowAmount.value;
    this.place(x, z, yaw);
    this.snowAmount.value = snow;
    for (const id of [...CLIPS, ...EXTRA_CLIPS]) this.blend[id] = id === 'idle' ? 1 : 0;
    this.actions.idle.time = 0;
  }

  go(...path: Point[]): void { this.walk.path = path; }

  /** A szája és a gesztusai a szöveg ritmusát követik. Üres szövegre elhallgat. */
  speak(text: string, pace: number): void {
    const list = syllables(text, pace), last = list.at(-1);
    this.speech = last && { list, time: 0, end: last.start + last.length };
    if (last) this.gesture = this.gesture === 'talk' ? 'talkCalm' : 'talk';
  }

  update(dt: number, player: Point, probes: Probes, lit: ReadonlySet<string>): void {
    if (this.ride) { this.seated(this.ride, dt, probes, lit); return; }
    this.shadow.visible = this.offset.y === 0;
    const { walk } = this, { x, z } = walk;
    stepWalk(walk, dt, player, this.lookAt);
    const moved = Math.hypot(walk.x - x, walk.z - z);
    this.strides += moved / MathUtils.lerp(this.self.stride, this.self.run?.stride ?? 0, this.running);
    this.snowAmount.value = snowAfter(this.snowAmount.value, roomAt(walk.x, walk.z) === OUTSIDE, dt);
    // A lépcsőn nem ugrik, hanem lép.
    this.height = MathUtils.damp(this.height, floorHeight(walk.x, walk.z), C.stepRate, dt);
    this.object.position.set(walk.x, this.height, walk.z).add(this.offset);
    this.object.rotation.y = walk.yaw;
    this.animate(dt);
    this.object.updateMatrixWorld(true);
    this.pose(dt);
    this.light.update(dt, walk.x, this.eye.y, walk.z, probes, lit);
  }

  /** Mennyire fut, 0..1. Aki nem siet, az gyorsabb lépésnél is csak sétál. */
  private get running(): number { return this.actions.run && this.walk.haste ? MathUtils.smoothstep(this.walk.speed, ...C.runFrom) : 0; }

  private seated(ride: Ride, dt: number, probes: Probes, lit: ReadonlySet<string>): void {
    this.shadow.visible = false;
    this.object.position.set(ride.x, ride.y, ride.z);
    this.object.rotation.y = ride.yaw;
    for (const id of [...CLIPS, ...EXTRA_CLIPS]) this.actions[id]?.setEffectiveWeight(id === 'exit' ? 1 : 0);
    if (this.actions.exit) this.actions.exit.time = ride.time;
    this.mix(dt);
    this.object.updateMatrixWorld(true);
    this.pose(dt);
    this.light.update(dt, ride.x, ride.y, ride.z, probes, lit);
  }

  /** Méréshez: a legnagyobb rándulás milliméterben, 60 képkocka/mp mellett. */
  shake(seconds: number, player: Point, probes: Probes, lit: ReadonlySet<string>): number {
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
    const { walk, actions } = this, moving = Math.min(1, walk.speed / (this.self.pace * 0.6)), step = Math.max(moving, walk.turning * C.turnStep);
    this.untilLook -= dt;
    if (this.untilLook < 0 && step === 0 && !this.speech) {
      this.untilLook = C.lookEvery * (0.7 + 0.6 * Math.random());
      actions.look.reset().play().setEffectiveWeight(0);
    }
    const talk = this.speech ? 1 - moving : 0;
    const wish: Record<ClipId, number> = { idle: 0, look: actions.look.isRunning() && !this.speech && actions.look.time < actions.look.getClip().duration - C.fade ? 1 - step : 0, talk: 0, talkCalm: 0, walk: step * (1 - this.running), run: step * this.running, exit: 0 };
    wish[this.gesture] = talk * (1 - step);
    let sum = 0;
    this.actions.exit?.setEffectiveWeight(0);
    for (const id of [...CLIPS, 'run'] as const) if (id !== 'idle') {
      // Lassan indul és lassan áll meg, különben váltáskor megrándulna.
      const step = (dt / C.fade) * (walk.haste ?? 1), blend = this.blend[id] += MathUtils.clamp(wish[id] - this.blend[id], -step, step), weight = MathUtils.smootherstep(blend, 0, 1);
      actions[id]?.setEffectiveWeight(weight);
      sum += weight;
    }
    actions.idle.setEffectiveWeight(Math.max(0.001, 1 - sum));
    actions.walk.setEffectiveTimeScale(walk.speed > 0.05 ? walk.speed / this.self.clipSpeed : C.turnPace);
    if (this.self.run) actions.run?.setEffectiveTimeScale(walk.speed / this.self.run.clipSpeed);
    this.mix(dt);
  }

  /** A keverő lép egyet; előtte a ráadott fordulatok lekerülnek. */
  private mix(dt: number): void {
    for (const [bone, base] of this.posed) bone.quaternion.copy(base);
    this.mixer.update(dt);
    for (const [bone, base] of this.posed) base.copy(bone.quaternion);
  }

  /** A mozgás fölött: hajlott hát, a lámpát tartó kar, tekintet, pislogás, száj. */
  private pose(dt: number): void {
    const b = this.bones, { yaw } = this.walk, { stoop } = this.self;
    RIGHT.set(-Math.cos(yaw), 0, Math.sin(yaw));
    this.raised = MathUtils.damp(this.raised, this.lampRaise, C.raiseRate, dt);
    for (const [bone, calm] of this.rest) bone.quaternion.slerp(calm, this.fingers.includes(bone) ? 1 : C.armCalm);
    b.collar.updateWorldMatrix(false, true);
    this.bent = MathUtils.damp(this.bent, this.bow, C.raiseRate, dt);
    this.rotate(b.spine, RIGHT, -stoop - this.bent);
    if (this.lamp) {
      this.thrust = MathUtils.damp(this.thrust, this.dazzle, C.dazzleRate, dt);
      this.rotate(b.arm, RIGHT, this.lift(0));
      this.rotate(b.arm, UP, C.arm.inward * this.thrust);
      this.rotate(b.forearm, RIGHT, this.lift(1));
      this.rotate(b.hand, RIGHT, this.lift(2));
      for (const f of this.fingers) f.rotateZ(C.curl);
    }

    b.head.getWorldPosition(at);
    at.y += C.eyeAbove;
    this.eye.copy(at);
    if (this.lookAt) gazeAt(yaw, at, this.lookAt, this.wanted); else this.wanted.yaw = this.wanted.pitch = 0;
    this.gaze.yaw = MathUtils.damp(this.gaze.yaw, this.wanted.yaw, C.gazeRate, dt);
    this.gaze.pitch = MathUtils.damp(this.gaze.pitch, this.wanted.pitch, C.gazeRate, dt);
    // A felvett mozgás is forgatja a fejet: a hiányzó részt adjuk hozzá, így tényleg a játékosra néz.
    this.hold = MathUtils.damp(this.hold, this.lookAt ? C.gazeHold : 0, C.gazeRate, dt);
    other.copy(this.forward).applyQuaternion(b.head.getWorldQuaternion(turn));
    const dy = turnBetween(Math.atan2(other.x, other.z), yaw + this.gaze.yaw) * this.hold, dp = (this.gaze.pitch - Math.asin(MathUtils.clamp(other.y, -1, 1))) * this.hold + stoop * (1 - this.hold);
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
    if (this.lamp) {
      b.hand.updateWorldMatrix(true, false);
      this.lamp.object.position.copy(at.set(...C.grip).applyMatrix4(b.hand.matrixWorld));
      this.object.worldToLocal(this.lamp.object.position);
      this.lamp.object.rotation.set(Math.sin(this.actions.walk.time * 8.6) * 0.07 * Math.min(1, this.walk.speed), 0, 0);
      this.lamp.update(dt);
    }

    b.footL.getWorldPosition(at);
    b.footR.getWorldPosition(other);
    at.add(other).multiplyScalar(0.5);
    this.shadow.position.copy(this.object.worldToLocal(at)).setY(floorHeight(this.walk.x, this.walk.z) - this.height + 0.004);
  }

  /** A lámpát tartó kar szöge: 0 felkar, 1 alkar, 2 kéz. */
  private lift(i: 0 | 1 | 2): number { return MathUtils.lerp(MathUtils.lerp(C.arm.carry[i], C.arm.raised[i], this.raised), C.arm.dazzle[i], this.thrust); }

  /** A csontot a világ egy tengelye körül fordítja el, a gyerekeivel együtt. */
  private rotate(bone: Bone, axis: Vector3, angle: number): void {
    if (angle === 0) return;
    bone.parent!.getWorldQuaternion(parent);
    turn.setFromAxisAngle(axis, angle);
    bone.quaternion.premultiply(parent).premultiply(turn).premultiply(parent.invert());
    bone.updateWorldMatrix(false, true);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.object.traverse((o) => { if (o instanceof SkinnedMesh) { o.geometry.dispose(); o.skeleton.dispose(); } });
    for (const m of this.materials) { m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); }
    this.shadow.geometry.dispose();
    this.shadow.material.map?.dispose();
    this.shadow.material.dispose();
    this.lamp?.dispose();
  }
}

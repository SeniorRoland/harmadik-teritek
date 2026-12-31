import { CylinderGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, type MeshStandardMaterial, type Object3D, type Sprite, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GROUND, PLOW as P, PROLOGUE } from '../config';
import { MODELS } from '../core/assetManifest';
import { boxesGeometry } from './boxes';
import { createHalo } from './characters/CarbideLamp';
import { fitModel } from './fitModel';
import { CAR_LIGHT } from './streetLight';
import type { Surfaces } from './surfaces';

type Phase = 'away' | 'arriving' | 'parked' | 'pausing' | 'backing' | 'leaving' /* a bányaudvaron: */ | 'resting' | 'starting' | 'reversing' | 'going';
const SAMPLES = 48;
const STRAIGHT = P.from[0] - P.bend[0][0], AWAY = P.bend[0][0] - P.to[0];
const toEye = new Vector3();

type Track = { x: number; z: number; at: number }[];
/** A pontok, és a megtett hossz mindegyiknél. */
function track(points: readonly { x: number; z: number }[]): Track {
  const out: Track = [];
  for (const { x, z } of points) { const last = out.at(-1); out.push({ x, z, at: last ? last.at + Math.hypot(x - last.x, z - last.z) : 0 }); }
  return out;
}
/** A kanyar pontjai. */
function bend(): Track {
  const [a, b, c, d] = P.bend, out: { x: number; z: number }[] = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES, u = 1 - t, mix = (k: 0 | 1) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k];
    out.push({ x: mix(0), z: mix(1) });
  }
  return track(out);
}
const BEND = bend(), TURN = BEND[SAMPLES]!.at;

/** A polgármester hókotrója: a mozgása és a fényei. A fényszórót és a forgófényt a kinti anyagok számolják, új lámpa nem kerül a jelenetbe. */
export class Plow {
  readonly object = new Group();
  phase: Phase = 'away';
  x: number = P.from[0];
  z: number = P.from[1];
  yaw = -Math.PI / 2;
  speed = 0;
  /** Két kör, amelyen a játékos nem mehet át. */
  readonly bodies = [1, -1].map((side) => ({ walk: { x: 0, z: 0 }, radius: P.body.radius, side }));
  /** A sofőr ajtaja: 0 csukva, 1 nyitva; lágyan követi. */
  door = 0;
  /** Mennyire van nyitva éppen. */
  opened = 0;
  private leaf: Object3D | undefined;
  private readonly halos: Sprite[];
  private readonly lampsAt: Vector3[];
  private readonly beacon: Sprite;
  private readonly glowing = new Map<string, MeshBasicMaterial>();
  private readonly painted = new Set<MeshStandardMaterial>();
  private readonly dome = new MeshBasicMaterial({ color: 0x000000 });
  /** Megtett út a kezdőponttól, illetve távozáskor a kanyar elejétől. */
  private along = 0;
  private time = 0;
  private turned = 0;
  /** Az út a bányaudvarról: tolatva, majd előre. */
  private route: { back: Track; on: Track } | undefined;

  constructor(private readonly surfaces: Surfaces) {
    this.object.name = 'plow';
    const { head, beacon } = P, color = PROLOGUE.head.color;
    const shine = (x: number, y: number, z: number, size: number) => {
      const halo = createHalo(0xffffff, size);
      halo.material.color.setRGB(...color);
      halo.position.set(x, y, z);
      return halo;
    };
    this.halos = [...[-1, 1].map((s) => shine(s * head.x, head.y, head.z, head.halo)), ...P.roof.x.map((x) => shine(x, P.roof.y, P.roof.z, P.roof.halo))];
    this.lampsAt = this.halos.map((h) => h.position.clone());
    this.beacon = createHalo(0xff9a1c, beacon.halo);
    const dome = new Mesh(new CylinderGeometry(0.07, 0.085, 0.15, 16), this.dome);
    dome.position.set(beacon.x, beacon.y, beacon.z);
    this.beacon.position.copy(dome.position);
    this.object.add(...this.halos, this.beacon, dome);
    this.hide();
  }

  get gone(): boolean { return this.phase === 'away'; }
  /** A bányaudvaron mozog. */
  get rolling(): boolean { return this.phase === 'starting' || this.phase === 'reversing' || this.phase === 'going'; }

  async load(): Promise<void> {
    const { file, size, front } = MODELS.snowPlow;
    let model: Object3D | undefined;
    try {
      model = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL + file)).scene;
      model.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.material = this.finish(o.material as MeshStandardMaterial);
      });
      this.leaf = model.getObjectByName('door');
    } catch {
      console.warn(`Hiányzó fájlok, helyettesítő látvánnyal: ${file}`);
      const [w, h, d] = size;
      model = new Mesh(boxesGeometry([{ x0: -w / 2, x1: w / 2, y0: 0, y1: h, z0: -d / 2, z1: d / 2 }]), this.surfaces.outdoor('plaster', 0x858585));
    }
    this.object.add(fitModel(model, size, front));
  }

  /** Az üveg havas és áttetsző, a lámpák üvege izzik, a többi kinti felület. A fülke belül sötét. */
  private finish(material: MeshStandardMaterial): MeshStandardMaterial | MeshBasicMaterial {
    if (material.name === 'dash') return material;
    if (material.name === 'lens' || material.name === 'tail') {
      const glass = this.glowing.get(material.name) ?? new MeshBasicMaterial({ name: material.name });
      this.glowing.set(material.name, glass);
      if (material.name === 'lens') glass.color.setRGB(...PROLOGUE.head.color).multiplyScalar(P.lens); else glass.color.setRGB(...P.tail);
      material.dispose();
      return glass;
    }
    if (this.painted.has(material)) return material;
    this.painted.add(material);
    if (material.name === 'glass') {
      material.transparent = true;
      material.depthWrite = false;
      // A hó hátulról is átdereng.
      material.emissiveMap = material.map;
      material.emissive.setRGB(...P.frost);
    }
    return this.surfaces.paint(material, material.name === 'shell' ? 'if (!gl_FrontFacing) diffuseColor.rgb *= 0.1;' : undefined);
  }

  /** Az autó közepéhez mért pont a világban: balra és előre. */
  place(at: { x: number; z: number }): { x: number; z: number } {
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    return { x: this.x + at.x * cos + at.z * sin, z: this.z - at.x * sin + at.z * cos };
  }

  /** Méréshez: a zsanértól hátrafelé álló ajtólap vége ennyire áll ki oldalra (1: merőlegesen kifelé, negatív: befelé). */
  get swing(): number { return -Math.sin(this.leaf?.rotation.y ?? 0); }

  arrive(): void { this.start('arriving'); }
  /** Már a kapu előtt áll. */
  park(): void { this.start('parked'); this.along = STRAIGHT + TURN; this.follow(); }
  /** A bányaudvaron áll, leállított motorral: csak a helyzetfénye dereng (4. fejezet). */
  rest({ x, z, yawDeg, halo, lens }: { x: number; z: number; yawDeg: number; halo: number; lens: number }): void {
    this.hide();
    this.phase = 'resting';
    this.x = x; this.z = z;
    this.yaw = MathUtils.degToRad(yawDeg);
    if (this.leaf) this.leaf.rotation.y = 0;
    this.object.position.set(x, GROUND.level, z);
    this.object.rotation.y = this.yaw;
    this.object.visible = true;
    this.halos.forEach((h, i) => { h.visible = i < 2; h.scale.setScalar(halo); h.material.opacity = 0.5; });
    this.beacon.visible = false;
    this.dome.color.setRGB(0.05, 0.02, 0.002);
    this.glowing.get('lens')?.color.setRGB(...PROLOGUE.head.color).multiplyScalar(lens);
    this.object.updateMatrixWorld(true);
  }
  /** Beindítja a motort, és a megadott úton elmegy. */
  depart({ back, on }: { back: readonly { x: number; z: number }[]; on: readonly { x: number; z: number }[] }): void {
    this.route = { back: track(back), on: track(on) };
    this.start('starting');
    this.halos.forEach((h, i) => h.scale.setScalar(i < 2 ? P.head.halo : P.roof.halo));
    this.beacon.visible = true;
    this.glowing.get('lens')?.color.setRGB(...PROLOGUE.head.color).multiplyScalar(P.lens);
  }
  leave(): void { if (this.phase === 'parked') { this.phase = 'pausing'; this.time = 0; } }

  hide(): void {
    this.phase = 'away';
    this.speed = this.door = this.opened = 0;
    this.object.visible = false;
    CAR_LIGHT.carHead.value.w = CAR_LIGHT.beacon.value.w = 0;
  }

  private start(phase: Phase): void {
    this.phase = phase;
    this.along = this.speed = this.time = 0;
    this.object.visible = true;
    this.follow();
  }

  /** `steady`: a forgófény villódzás nélkül, egyenletesen dereng. */
  update(dt: number, eye: { x: number; y: number; z: number }, steady: boolean): void {
    if (this.gone) return;
    this.time += dt;
    this.opened = MathUtils.damp(this.opened, this.door, P.door.rate, dt);
    if (this.leaf) this.leaf.rotation.y = -MathUtils.degToRad(P.door.open) * this.opened;
    if (this.phase === 'resting') return;
    if (this.rolling) this.roll(dt, eye); else this.drive(dt, eye);
    if (this.gone) return;
    this.shine(dt, eye, steady);
  }

  private drive(dt: number, eye: { x: number; z: number }): void {
    if (this.phase === 'parked') return;
    if (this.phase === 'pausing') { if (this.time > P.pause) this.phase = 'backing'; return; }
    const back = this.phase === 'backing', away = this.phase === 'leaving';
    const left = back ? this.along - STRAIGHT : away ? Infinity : STRAIGHT + TURN - this.along;
    // A kanyarig egyenletes, ott lelassít, és a megállóban áll meg.
    const slow = (rest: number, end: number) => Math.sqrt(end * end + 2 * P.acceleration * Math.max(0, rest));
    let target = Math.min(back ? P.backSpeed : P.cruise, slow(left, 0) + 0.05);
    if (this.phase === 'arriving') target = Math.min(target, slow(STRAIGHT - this.along, P.turnSpeed));
    if (this.inWay(eye, back, left)) target = 0;
    this.speed += Math.max(-P.brake * dt, Math.min(P.acceleration * dt, target - this.speed));
    this.along += Math.min(left, this.speed * dt) * (back ? -1 : 1);
    if (left <= this.speed * dt + 1e-3) {
      this.speed = 0;
      if (back) { this.phase = 'leaving'; this.along = 0; } else this.phase = 'parked';
    }
    if (away && this.along >= AWAY) { this.hide(); return; }
    this.follow();
  }

  /** A bányaudvarról: vár, kitolat, megáll, és előre elmegy. */
  private roll(dt: number, eye: { x: number; z: number }): void {
    if (this.phase === 'starting') { if (this.time > P.pause) this.phase = 'reversing'; return; }
    const back = this.phase === 'reversing', way = back ? this.route!.back : this.route!.on, left = way.at(-1)!.at - this.along;
    let target = back ? Math.min(P.backSpeed, Math.sqrt(2 * P.acceleration * Math.max(0, left)) + 0.05) : P.cruise;
    if (this.inWay(eye, back, left)) target = 0;
    this.speed += Math.max(-P.brake * dt, Math.min(P.acceleration * dt, target - this.speed));
    this.along += Math.min(left, this.speed * dt);
    if (left <= this.speed * dt + 1e-3) {
      if (!back) { this.hide(); return; }
      this.phase = 'going';
      this.along = this.speed = 0;
    }
    this.follow();
  }

  /** Áll-e a játékos az útjában. `left`: a hátralévő út; aki a megállón túl áll, az nincs útban. */
  private inWay(eye: { x: number; z: number }, back: boolean, left: number): boolean {
    const dx = eye.x - this.x, dz = eye.z - this.z, sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), ahead = (dx * sin + dz * cos) * (back ? -1 : 1);
    return ahead > 0 && ahead < Math.min(P.clear.ahead, left + P.clear.front) && Math.abs(dx * cos - dz * sin) < P.clear.aside;
  }

  /** A megtett út szerinti hely és irány. */
  private follow(): void {
    const s = this.along - STRAIGHT;
    if (this.rolling) {
      const back = this.phase !== 'going';
      this.locate(back ? this.route!.back : this.route!.on, this.along);
      if (back) this.yaw += Math.PI;
    } else if (this.phase === 'leaving' || s <= 0) {
      this.x = this.phase === 'leaving' ? P.bend[0][0] - this.along : P.from[0] - this.along;
      this.z = P.from[1];
      this.yaw = -Math.PI / 2;
    } else this.locate(BEND, s);
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    for (const { walk, side } of this.bodies) { walk.x = this.x + sin * P.body.offset * side; walk.z = this.z + cos * P.body.offset * side; }
    this.object.position.set(this.x, GROUND.level, this.z);
    this.object.rotation.y = this.yaw;
    this.object.updateMatrixWorld();
  }

  /** Hely és irány az út mentén. */
  private locate(way: Track, s: number): void {
    const end = way.length - 1;
    let i = 1;
    while (i < end && way[i]!.at < s) i++;
    const a = way[i - 1]!, b = way[i]!, k = Math.min(1, (s - a.at) / (b.at - a.at));
    this.x = a.x + (b.x - a.x) * k;
    this.z = a.z + (b.z - a.z) * k;
    // Simán fordul: a két szomszédos szakasz iránya között.
    const n = way[Math.min(end, i + 1)]!, from = Math.atan2(b.x - a.x, b.z - a.z), to = n === b ? from : Math.atan2(n.x - b.x, n.z - b.z);
    this.yaw = from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
  }

  private shine(dt: number, eye: { x: number; y: number; z: number }, steady: boolean): void {
    const { head, beacon } = P, sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), { carHead, carDir, beacon: turning, beaconDir } = CAR_LIGHT;
    carHead.value.set(this.x + sin * head.z, GROUND.level + head.y, this.z + cos * head.z, head.power);
    carDir.value.set(sin * Math.cos(head.tilt), Math.sin(head.tilt), cos * Math.cos(head.tilt));
    this.turned += dt * beacon.turns * Math.PI * 2;
    turning.value.set(this.x + sin * beacon.z, GROUND.level + beacon.y, this.z + cos * beacon.z, beacon.power);
    beaconDir.value.set(Math.cos(this.turned), steady ? 1 : 0, Math.sin(this.turned));

    toEye.set(eye.x - this.x, 0, eye.z - this.z).normalize();
    const front = Math.max(0, toEye.x * sin + toEye.z * cos), flash = steady ? beacon.still * 2 : Math.max(0, toEye.x * beaconDir.value.x + toEye.z * beaconDir.value.z) ** 6;
    // A néző felé tolva: különben a karosszéria belevágna a fényudvarba.
    this.halos.forEach((h, i) => {
      const at = this.lampsAt[i]!;
      this.object.worldToLocal(h.position.set(eye.x, eye.y, eye.z)).sub(at);
      h.position.multiplyScalar(Math.min(0.5, head.nearer / h.position.length())).add(at);
      h.material.opacity = front * front;
      h.visible = front > 0.05;
    });
    this.beacon.material.opacity = 0.18 + 0.82 * Math.min(1, flash);
    this.dome.color.setRGB(1.2 + 7 * flash, 0.5 + 2.9 * flash, 0.03 + 0.2 * flash);
  }
}

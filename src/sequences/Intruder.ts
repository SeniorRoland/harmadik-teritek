import { MathUtils, type Object3D, SpotLight, Vector3 } from 'three';
import { CARBIDE_LAMP, HUNTER as H, INTRUDER as I, PLAYER } from '../config';
import type { SoundOutput } from '../audio/SoundDirector';
import type { PlayerController } from '../player/PlayerController';
import { createHunter, type Hunter, type Noise, type NoiseKind, type Orders, type Quarry, stepHunter } from '../story/chapter3/hunter';
import type { Figure } from '../world/characters/loadFigure';
import { Floor } from '../world/characters/navigate';
import { type Point, turnBetween, yawTo } from '../world/characters/walk';
import { showerBox } from '../world/propLayout';
import { OUTSIDE, roomAt } from '../world/rooms';
import type { World } from '../world/World';
import { stepFigure } from './doorway';

export interface IntruderHost {
  world: World;
  audio: Pick<SoundOutput, 'play'> & { hush(id: 'mask_in' | 'mask_out'): void };
  player: PlayerController;
  /** A játékos szeme. */
  eye: Vector3;
  phone: () => boolean;
  hidden: () => boolean;
  steady: () => boolean;
  switchLamp: (room: string) => void;
  /** A légzése először hallatszik. */
  breathHeard: () => void;
  caught: () => void;
}

const SHOWER = showerBox();
const NOWHERE = new Vector3(99, 0, 99), chest = new Vector3(), look = new Vector3(), ahead = new Vector3();

/** Az álarcos alak teste: a `hunter.ts` dönt, ez jár, ajtót nyit és csuk, világít és lélegzik. */
export class Intruder {
  /** A lámpája fénye: előre világít, és valódi árnyékot vet, így nem szivárog át a falon. */
  readonly beam = new SpotLight(CARBIDE_LAMP.color, 0, I.beam.distance, MathUtils.degToRad(I.beam.angleDeg), I.beam.penumbra, 2);
  /** Mozdult a fénye: új árnyék kell. */
  beamMoved = false;
  hunter: Hunter = createHunter(1);
  /** A házban van. */
  present = false;
  orders: Orders | undefined;
  readonly floor = new Floor();
  private readonly doors: { open: boolean; pending: boolean }[];
  private lit = 0;
  private noise: Noise | undefined;
  private playerSteps = 0;
  private steps = 0;
  private shadowIn = 0;
  private shadowOf: 'fire' | 'lamp' = 'fire';
  private breathIn = 0;
  /** Még ennyi ideig tartja Dani szeme elé a lámpát, és nem mozdul. */
  private dazzling = 0;
  private inhale = true;
  private holding = false;
  private sinceHeard = Infinity;
  private clock = 0;
  private facing = 0;
  private readonly quarry: Quarry = { x: 0, z: 0, phone: false, hidden: false, outside: false };

  constructor(private readonly host: IntruderHost, readonly who: Figure) {
    const { beam } = this;
    beam.name = 'intruderBeam';
    beam.castShadow = true;
    beam.shadow.bias = -0.0008;
    beam.shadow.normalBias = 0.02;
    beam.shadow.camera.near = 0.08;
    beam.shadow.autoUpdate = false;
    // A közeli fénye csak őt magát világítja meg.
    if (who.lamp) { who.lamp.light.distance = I.glow; who.lamp.glare = I.glare; }
    who.object.visible = false;
    this.doors = host.world.doors.map((d) => ({ open: d.isOpen, pending: false }));
  }

  get objects(): Object3D[] { return [this.who.object, this.beam, this.beam.target]; }

  /** Belép a pinceajtón. */
  enter(seed: number): void {
    const { who, host } = this;
    this.hunter = createHunter(seed);
    this.orders = undefined;
    this.present = true;
    this.breathIn = 1;
    this.sinceHeard = Infinity;
    this.noise = undefined;
    who.place(H.at.cellar.x, H.at.cellar.z, 0);
    who.object.visible = true;
    host.world.figures.push(who);
    this.syncDoors();
  }

  /** Eltűnik: lement a pincébe. */
  leave(): void {
    const { figures } = this.host.world, at = figures.indexOf(this.who);
    if (at >= 0) figures.splice(at, 1);
    this.present = false;
    this.who.object.visible = false;
    this.beam.intensity = 0;
    this.beamMoved = true;
  }

  /** Dani zajt csap: lépés, ajtó, kapcsoló, szekrény. A hangosabb számít. */
  heard(kind: NoiseKind, x: number, z: number): void {
    if (this.noise && H.hear[this.noise.kind][0] > H.hear[kind][0]) return;
    this.noise = { kind, x, z, muffled: false };
  }

  update(dt: number): void {
    if (!this.present) return;
    const { who, host, quarry, hunter } = this, { world, player } = host, { walk } = who;
    this.clock += dt;
    this.listenForPlayer();
    quarry.x = player.position.x;
    quarry.z = player.position.z;
    quarry.phone = host.phone();
    quarry.hidden = host.hidden();
    quarry.outside = roomAt(quarry.x, quarry.z) === OUTSIDE;
    const tucked = this.crouched() && !quarry.phone && quarry.x > SHOWER.x0 && quarry.x < SHOWER.x1 && quarry.z > SHOWER.z0 && quarry.z < SHOWER.z1;
    const { noise } = this;
    if (noise) noise.muffled = world.blocked(walk.x, walk.z, noise.x, noise.z, I.earHeight);
    this.dazzling = Math.max(0, this.dazzling - dt);
    if (this.dazzling > 0) { this.blind(dt); return; }
    const orders = this.orders = stepHunter(hunter, {
      dt, x: walk.x, z: walk.z, yaw: this.facing, arrived: walk.path.length === 0, player: quarry, noise,
      // Aki a zuhanyfal mögött guggol, azt csak a tálca nyitott oldala felől látja.
      clear: () => !(tucked && walk.z < SHOWER.z0) && world.sees(who.eye, chest.set(quarry.x, host.eye.y - I.chest, quarry.z)), lit: (room) => world.isLit(room),
    }, this.floor);
    this.noise = undefined;
    if (orders.path) walk.path = orders.path;
    walk.pace = orders.pace;
    for (const act of orders.acts) {
      if (act.type === 'lamp') host.switchLamp(act.room);
      else if (act.type === 'caught') { this.dazzling = I.dazzle.hold; host.caught(); }
      else this.useDoor(act.id, act.open);
    }
    this.lit = world.litLamps().length;
    who.lampRaise = orders.raise ? 1 : I.carry;
    who.dazzle = orders.dazzle || this.dazzling > 0 ? 1 : 0;
    who.lookAt = this.gaze(orders);
    if (who.lamp) { who.lamp.steady = host.steady(); who.lamp.glare = who.dazzle ? I.dazzle.glare : I.glare; }
    // Amit megnéz, afelé egész testtel odafordul.
    if (orders.face && !orders.sweep && !who.walk.path.length) who.walk.turning = 1;
    // Akit nem érhet el, az nem áll az útjában.
    stepFigure(world, who, quarry.hidden || quarry.outside ? NOWHERE : host.eye, dt);
    this.shutBehind(orders);
    this.syncDoors();
    this.sound(dt, orders);
    this.shine(dt, orders);
  }

  /** Amíg elvakítja, áll, és feltartja a lámpát. */
  private blind(dt: number): void {
    const { who, host } = this;
    this.noise = undefined;
    // Dani felé fordulva marad; az útját utána tervezi meg újra.
    who.walk.path = [];
    who.walk.speed = 0;
    this.hunter.sent = false;
    who.update(dt, NOWHERE, host.world.probes, host.world.shownLamps());
    this.syncDoors();
    if (this.orders) this.shine(dt, this.orders);
  }

  /** Merre néz: Danira, a zaj felé, vagy körbevilágít. Járás közben maga elé. */
  private gaze(orders: Orders): Point & { y: number } | undefined {
    const { who, host } = this, { walk } = who;
    if (orders.sweep) {
      const a = walk.yaw + Math.sin(this.clock * I.sweep.rate) * I.sweep.angle;
      return look.set(walk.x + Math.sin(a) * 2, who.eye.y - 0.35, walk.z + Math.cos(a) * 2);
    }
    if (orders.stare && !host.hidden()) return host.eye;
    return orders.face && !walk.path.length ? look.set(orders.face.x, who.eye.y - 0.2, orders.face.z) : undefined;
  }

  private crouched(): boolean { return this.host.eye.y - this.host.player.position.y < (PLAYER.eyeHeight + PLAYER.crouchEyeHeight) / 2; }

  private listenForPlayer(): void {
    const { world, player } = this.host, { x, z } = player.position, steps = Math.floor(player.strides);
    if (steps !== this.playerSteps) {
      this.playerSteps = steps;
      if (roomAt(x, z) !== OUTSIDE) this.heard(this.crouched() ? 'crouch' : player.speed > (PLAYER.walkSpeed + PLAYER.fastSpeed) / 2 ? 'fast' : 'walk', x, z);
    }
    world.doors.forEach((d, i) => { if (d.isOpen !== this.doors[i]!.open) this.heard('door', d.x, d.z); });
    if (world.litLamps().length !== this.lit) this.heard('switch', x, z);
  }

  /** Amit az ajtókkal ő tett, az neki nem zaj. */
  private syncDoors(): void {
    this.host.world.doors.forEach((d, i) => { this.doors[i]!.open = d.isOpen; });
    this.lit = this.host.world.litLamps().length;
  }

  private useDoor(id: string, open: boolean): void {
    const { doors } = this.host.world, i = doors.findIndex((d) => d.id === id), door = doors[i];
    if (!door) return;
    if (!open) this.doors[i]!.pending = true;
    else if (!door.isOpen) door.toggle();
  }

  /** Becsukja maga után az ajtót, ha már elfér mellette, és nem Dani útja vezet arra. */
  private shutBehind(orders: Orders): void {
    const { host, who } = this, { x, z } = host.player.position;
    host.world.doors.forEach((d, i) => {
      const door = this.doors[i]!, away = Math.hypot(d.x - who.walk.x, d.z - who.walk.z);
      if (away < I.through && d.id !== 'front') door.pending = true;
      if (!door.pending || away < H.shutBehind) return;
      const kept = orders.leaveOpen.includes(d.id), inTheWay = Math.hypot(d.x - x, d.z - z) < I.doorway && !host.hidden();
      // Messziről már nem nyúl vissza érte.
      if (away > I.letGo) door.pending = false;
      else if (!kept && !inTheWay) { door.pending = false; if (d.isOpen) d.toggle(); }
    });
  }

  private sound(dt: number, orders: Orders): void {
    const { host, who } = this, near = Math.hypot(who.eye.x - host.eye.x, who.eye.z - host.eye.z), steps = Math.floor(who.strides);
    if (steps !== this.steps) {
      this.steps = steps;
      host.audio.play('npc_wood', { at: who.object.position, rate: I.step.rate * (1 + (steps % 2 ? 1 : -1) * I.step.limp), volume: I.step.volume });
    }
    this.sinceHeard += dt;
    if (!orders.breathing) {
      if (!this.holding) { host.audio.hush('mask_in'); host.audio.hush('mask_out'); }
      this.holding = true;
      // A visszatartott levegőt először kifújja.
      this.breathIn = I.breath.held;
      this.inhale = false;
      return;
    }
    this.holding = false;
    if ((this.breathIn -= dt) > 0) return;
    const { rates, gap, rest } = I.breath, rate = orders.stare ? rates.close : rates.calm;
    host.audio.play(this.inhale ? 'mask_in' : 'mask_out', { at: who.eye, rate });
    this.breathIn = (this.inhale ? gap : rest) / rate;
    this.inhale = !this.inhale;
    if (near < I.captionRange && this.sinceHeard > I.captionEvery) { this.sinceHeard = 0; host.breathHeard(); }
    else if (near < I.captionRange) this.sinceHeard = 0;
  }

  /** A lámpa kévéje arra fordul, amerre a feje. */
  private shine(dt: number, orders: Orders): void {
    const { beam, who, host } = this, { walk } = who, { lookAt } = who;
    const aside = lookAt ? MathUtils.clamp(turnBetween(walk.yaw, yawTo(walk, lookAt)), -I.beam.turn, I.beam.turn) : 0;
    this.facing = walk.yaw + MathUtils.damp(turnBetween(walk.yaw, this.facing), aside, I.beam.follow, dt);
    ahead.set(Math.sin(this.facing), 0, Math.cos(this.facing));
    if (who.lamp) who.lamp.light.getWorldPosition(beam.position); else beam.position.copy(who.eye);
    beam.position.addScaledVector(ahead, I.beam.forward);
    beam.target.position.copy(beam.position).addScaledVector(ahead, 3);
    beam.target.position.y += orders.raise ? I.beam.raised : I.beam.drop;
    beam.target.updateMatrixWorld();
    const t = this.clock, flicker = host.steady() ? 1 : 1 + CARBIDE_LAMP.flicker * (Math.sin(t * 11.3) * 0.5 + Math.sin(t * 17.9 + 1) * 0.3 + Math.sin(t * 5.1) * 0.4);
    beam.intensity = I.beam.intensity * (orders.raise ? I.beam.boost : 1) * flicker;
    if ((this.shadowIn -= dt) > 0) return;
    this.shadowIn = I.shadowInterval;
    this.beamMoved = true;
    if (roomAt(walk.x, walk.z) === 'living') host.world.movedShadow = this.shadowOf = this.shadowOf === 'fire' ? 'lamp' : 'fire';
  }
}

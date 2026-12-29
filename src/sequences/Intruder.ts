import { Light, MathUtils, type Object3D, SpotLight, Vector3 } from 'three';
import { ATTIC, CARBIDE_LAMP, COAL_PRINTS, HUNTER as H, INTRUDER as I, LADDER, PLAYER } from '../config';
import type { SoundOutput } from '../audio/SoundDirector';
import type { PlayerController } from '../player/PlayerController';
import { createHunter, type Hunter, type Noise, type NoiseKind, type Orders, type Quarry, stepHunter } from '../story/chapter3/hunter';
import type { Figure } from '../world/characters/loadFigure';
import { Floor } from '../world/characters/navigate';
import { type Point, turnBetween, yawTo } from '../world/characters/walk';
import { COAL_STANDS } from '../world/Footprints';
import { UNSEEN } from '../world/hatchView';
import { showerBox } from '../world/propLayout';
import { LOFT, OUTSIDE, roomAt } from '../world/rooms';
import type { World } from '../world/World';
import { startTrail } from './coalTrail';
import { stepFigure } from './doorway';

export interface IntruderHost {
  world: World;
  audio: Pick<SoundOutput, 'play'> & { hush(id: 'mask_in' | 'mask_out'): void };
  player: PlayerController;
  /** A játékos szeme. */
  eye: Vector3;
  phone: () => boolean;
  hidden: () => boolean;
  /** Dani épp a létrán mászik. */
  climbing: () => boolean;
  /** Felállítja a feldőlt széket. */
  raiseChair: () => void;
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
  /** Látszik-e a teste. */
  shown = true;
  private readonly bodyParts: Object3D[] = [];
  /** A házban van. */
  present = false;
  orders: Orders | undefined;
  readonly floor = new Floor();
  private readonly doors: { open: boolean; pending: boolean }[];
  private lit = 0;
  private noise: Noise | undefined;
  /** Mióta áll az egyik megállóhelyén, másodperc. */
  private standing = 0;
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
  /** Dani a padláson van; mennyire van az alak fent a létrán; és mióta világít körbe onnan. */
  private up = false;
  private climb = 0;
  private scan = 0;
  private readonly quarry: Quarry = { x: 0, z: 0, phone: false, hidden: false, outside: false, above: false, climbing: false };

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
    who.object.traverse((o) => { if (!(o instanceof Light)) this.bodyParts.push(o); });
    this.show(false);
    this.doors = host.world.doors.map((d) => ({ open: d.isOpen, pending: false }));
  }

  /** A létrán van, a padlás nyílásánál: Dani most nem mehet le mellette. */
  get onLadder(): boolean { return this.present && this.hunter.state === 'peek' && this.hunter.peeked; }

  get objects(): Object3D[] { return [this.who.object, this.beam, this.beam.target]; }

  /** A teste látszik vagy nem. A lámpája mindig a jelenetben marad: az eltűnő fénytől minden árnyaló újrafordulna. */
  private show(on: boolean): void {
    if (on === this.shown) return;
    this.shown = on;
    for (const part of this.bodyParts) part.layers.set(on ? 0 : UNSEEN);
  }

  /** A fejezet elején, a fekete kép alatt: `on` mellett látszik, hogy az anyagai és a textúrái elkészüljenek. */
  prepare(on: boolean): void {
    if (this.present) return;
    const { who, host } = this;
    if (on) who.update(0, NOWHERE, host.world.probes, host.world.shownLamps());
    this.show(on);
    if (who.lamp) who.lamp.light.intensity = 0;
  }

  /** Belép a pinceajtón. */
  enter(seed: number): void {
    const { who, host } = this;
    this.hunter = createHunter(seed);
    this.orders = undefined;
    this.present = true;
    this.breathIn = 1;
    this.sinceHeard = Infinity;
    this.noise = undefined;
    this.climb = 0;
    who.offset.set(0, 0, 0);
    who.place(H.at.cellar.x, H.at.cellar.z, 0);
    this.show(true);
    host.world.figures.push(who);
    startTrail(host.world.coalPrints);
    this.syncDoors();
  }

  /** Eltűnik: lement a pincébe. */
  leave(): void {
    const { figures } = this.host.world, at = figures.indexOf(this.who);
    if (at >= 0) figures.splice(at, 1);
    this.present = false;
    this.climb = 0;
    this.host.world.attic.showLamp(0, 0, 0, 0);
    this.show(false);
    if (this.who.lamp) this.who.lamp.light.intensity = 0;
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
    const up = this.up = roomAt(player.position.x, player.position.z, player.position.y) === LOFT;
    quarry.x = player.position.x;
    quarry.above = up;
    quarry.climbing = host.climbing();
    quarry.z = player.position.z;
    quarry.phone = host.phone();
    quarry.hidden = host.hidden();
    quarry.outside = !up && roomAt(quarry.x, quarry.z) === OUTSIDE;
    const tucked = !up && this.crouched() && !quarry.phone && quarry.x > SHOWER.x0 && quarry.x < SHOWER.x1 && quarry.z > SHOWER.z0 && quarry.z < SHOWER.z1;
    const { noise } = this;
    if (noise) noise.muffled = up || world.blocked(walk.x, walk.z, noise.x, noise.z, I.earHeight);
    this.dazzling = Math.max(0, this.dazzling - dt);
    if (this.dazzling > 0) { this.blind(dt); return; }
    const orders = this.orders = stepHunter(hunter, {
      dt, x: walk.x, z: this.climb > 0 ? I.climb.z : walk.z, yaw: this.facing, arrived: walk.path.length === 0, player: quarry, noise,
      // Aki a zuhanyfal mögött guggol, azt csak a tálca nyitott oldala felől látja.
      clear: () => !(tucked && walk.z < SHOWER.z0) && world.sees(who.eye, chest.set(player.position.x, host.eye.y - I.chest, quarry.z)), lit: (room) => world.isLit(room), chairUp: () => world.props.chair.up,
    }, this.floor);
    this.noise = undefined;
    if (orders.path) walk.path = orders.path;
    walk.pace = orders.pace;
    for (const act of orders.acts) {
      if (act.type === 'lamp') host.switchLamp(act.room);
      else if (act.type === 'caught') { this.dazzling = I.dazzle.hold; host.caught(); }
      else if (act.type === 'chair') host.raiseChair();
      else this.useDoor(act.id, act.open);
    }
    this.lit = world.litLamps().length;
    who.lampRaise = orders.raise ? 1 : I.carry;
    who.dazzle = orders.dazzle || this.dazzling > 0 ? 1 : 0;
    who.bow = orders.bow ? I.bow : 0;
    this.lift(dt, orders);
    who.lookAt = this.gaze(orders);
    if (who.lamp) { who.lamp.steady = host.steady(); who.lamp.glare = who.dazzle ? I.dazzle.glare : I.glare; }
    // Amit megnéz, afelé egész testtel odafordul.
    if (orders.face && !orders.sweep && !who.walk.path.length) who.walk.turning = 1;
    // Akit nem érhet el, az nem áll az útjában.
    stepFigure(world, who, quarry.hidden || quarry.outside || up ? NOWHERE : host.eye, dt);
    world.coalPrints.update(walk.x, walk.z, who.strides);
    this.linger(dt);
    this.shutBehind(orders);
    this.syncDoors();
    this.sound(dt, orders);
    this.shine(dt, orders);
    // A deszkák réseiben vele vándorol a fény.
    const { from } = ATTIC.lampBelow;
    world.attic.showLamp(walk.x, walk.z, this.facing, up ? MathUtils.smoothstep(hunter.time, from[0], from[1]) * (1 - this.climb) * this.beam.intensity / I.beam.intensity : 0);
  }

  /** Ahol sokáig áll, ott egyik lábáról a másikra nehezedik, és újabb nyomokat hagy. */
  private linger(dt: number): void {
    const { x, z, path } = this.who.walk, id = path.length ? undefined : COAL_STANDS.find((s) => { const { at } = COAL_PRINTS.stands[s]; return Math.hypot(at.x - x, at.z - z) < COAL_PRINTS.still; });
    this.standing = id ? this.standing + dt : 0;
    if (id) this.host.world.coalPrints.stand(id, Math.floor(this.standing / COAL_PRINTS.shift));
  }

  /** Fent a létrán: a teste a padlás nyílásában emelkedik, és onnan fordul körbe. */
  private lift(dt: number, orders: Orders): void {
    const { who, host, up } = this, { walk, offset } = who, before = this.climb, now = this.climb = up ? orders.climb : 0;
    if (now === 0) { offset.set(0, 0, 0); this.scan = 0; return; }
    const { rise, rungs, z, settle, turn, body } = I.climb, high = MathUtils.smoothstep(now, 0, 1) * rise;
    // A ferde létrával együtt halad: lent távolabb van tőle a fal, mint fent. Az elején odalép hozzá.
    offset.set(0, high, (z + (rise - high) / Math.tan(MathUtils.degToRad(LADDER.angleDeg)) - walk.z) * MathUtils.smoothstep(now, 0, settle));
    if (Math.floor(before * rungs) !== Math.floor(now * rungs)) host.audio.play('npc_wood', { at: who.object.position, rate: I.step.rate, volume: I.step.volume });
    if (orders.sweep) this.scan += dt;
    const wanted = orders.stare ? Math.atan2(this.quarry.x - walk.x, this.quarry.z - z) : Math.PI + Math.sin((this.scan * 2 * Math.PI) / H.peek.look) * turn * body;
    walk.yaw += MathUtils.damp(0, turnBetween(walk.yaw, wanted), I.beam.follow, dt);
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
    if (this.climb > 0 && !orders.stare) {
      const a = Math.PI + Math.sin((this.scan * 2 * Math.PI) / H.peek.look) * I.climb.turn;
      return look.set(who.eye.x + Math.sin(a) * 2, who.eye.y, who.eye.z + Math.cos(a) * 2);
    }
    if (orders.sweep) {
      const a = walk.yaw + Math.sin(this.clock * I.sweep.rate) * I.sweep.angle;
      return look.set(walk.x + Math.sin(a) * 2, who.eye.y - 0.35, walk.z + Math.cos(a) * 2);
    }
    if (orders.stare && !host.hidden()) return host.eye;
    return orders.face && !walk.path.length ? look.set(orders.face.x, who.eye.y - 0.2, orders.face.z) : undefined;
  }

  private crouched(): boolean { return this.host.eye.y - this.host.player.position.y < (PLAYER.eyeHeight + PLAYER.crouchEyeHeight) / 2; }

  private listenForPlayer(): void {
    const { world, player } = this.host, { x, y, z } = player.position, outside = roomAt(x, z, y) === OUTSIDE, steps = Math.floor(player.strides);
    if (steps !== this.playerSteps) {
      this.playerSteps = steps;
      if (!outside) this.heard(this.crouched() ? 'crouch' : player.speed > (PLAYER.walkSpeed + PLAYER.fastSpeed) / 2 ? 'fast' : 'walk', x, z);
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
    if (!open) { this.doors[i]!.pending = true; return; }
    // A reteszt Dani tolta be: belülről ő is kinyithatja.
    if (door.bolted) { door.bolted = false; this.host.audio.play('lock_turn', { at: { x: door.x, y: 1, z: door.z } }); }
    if (!door.isOpen) door.toggle();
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
    const { host, who } = this, near = Math.hypot(who.walk.x - host.eye.x, who.walk.z - host.eye.z), steps = Math.floor(who.strides);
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
    const aside = lookAt ? MathUtils.clamp(turnBetween(walk.yaw, this.climb > 0 ? Math.atan2(lookAt.x - who.eye.x, lookAt.z - who.eye.z) : yawTo(walk, lookAt)), -I.beam.turn, I.beam.turn) : 0;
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

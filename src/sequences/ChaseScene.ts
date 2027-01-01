import { MathUtils, type Sprite, Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER4 as C, GROUND } from '../config';
import type { MoveInput, PlayerController } from '../player/PlayerController';
import { createSeeker, retry, type Seeker, type SeekerOrders, type SeekerSenses, stepSeeker } from '../story/chapter4/seeker';
import { TEXTS4 } from '../story/chapter4/texts.hu';
import type { Story4Event, Story4State } from '../story/chapter4/types';
import type { SpokenLine } from '../ui/Subtitles';
import type { Point } from '../world/characters/walk';
import { turnBetween } from '../world/characters/walk';
import type { Grid } from '../world/characters/navigate';
import { mineRoom, onDoorstep } from '../world/mine/plan';
import { yardGround } from '../world/mine/yardGround';
import type { PhoneLight } from '../world/PhoneLight';
import type { World } from '../world/World';
import type { Beam, MineGabor } from './MineGabor';

export interface ChaseHost {
  readonly world: World;
  readonly audio: AudioEngine;
  readonly player: PlayerController;
  readonly phone: PhoneLight;
  readonly move: MoveInput;
  send(event: Story4Event): void;
  talking(): boolean;
  line(line: SpokenLine): void;
  name: string;
  /** Dani a megadott helyen áll, és arra néz. */
  put(at: { x: number; z: number; yawDeg: number }): void;
  /** Gábor a hókotróhoz ért. */
  boards(): void;
}

const { chase: K } = C, { lamp: L } = K, HALF = (K.sight.angleDeg * Math.PI) / 360;

/** SPEC-4 6.9, 8.6: Gábor zseblámpával keresi Danit az udvaron; az aknatoronynál közben karbidfény villan. */
export class ChaseScene {
  seeker: Seeker = createSeeker();
  /** Mennyire sötét a kép, amikor Gábor elkapta, 0..1. */
  dark = 0;
  private ground: Grid | undefined;
  /** Az elkapás óta eltelt idő; negatív, ha szabad. */
  private caught = -1;
  private moved = false;
  /** A karbidfény ideje: villanás, illetve égés; negatív, ha nem ég. */
  private flame = -1;
  private burning = false;
  private told = false;
  /** Hányszor szólította eddig Danit. */
  private called = 0;
  private readonly eye = new Vector3();
  private readonly chest = new Vector3();
  private readonly beam: Beam = { from: K.beam.from, to: K.sight.distance, halfAngle: HALF, level: K.beam.level };
  private readonly senses: SeekerSenses;
  /** Út az udvar tárgyai közt. */
  way(from: Point, to: Point): Point[] { return this.route(from, to); }
  private readonly route = (from: Point, to: Point): Point[] => (this.ground ??= yardGround()).route(from, to);

  constructor(private readonly host: ChaseHost, private readonly gabor: MineGabor) {
    this.senses = { dt: 0, x: 0, z: 0, yaw: 0, arrived: false, player: { x: 0, z: 0, phone: false, inside: false, gait: undefined }, clear: () => this.sees() };
  }

  /** Elkapás közben nem mozdulhat. */
  get frozen(): boolean { return this.caught >= 0; }
  /** Az útkereső rácsa a fekete kép alatt készül el, ne játék közben. */
  prepare(): void { this.ground ??= yardGround(); }

  begin(s: Story4State): void {
    this.seeker = createSeeker();
    // Aki az elhajtása után tölt be, azt már nem keresi.
    if (s.flags['plowGone']) this.seeker.state = 'gone';
    this.dark = 0;
    this.caught = this.flame = -1;
    this.burning = this.told = false;
    this.called = 0;
    this.glow(0);
    if (s.beat === 'chase' && s.beatSeconds === 0) this.start(false);
  }
  /** `on`: a beszélgetésből folytatva már kint áll. */
  start(on: boolean): void {
    const at = C.gabor.out.at(-1)!;
    if (!on) this.gabor.place(at.x, at.z, 0);
  }

  private light(): Sprite | undefined { return this.host.world.mine.towerLight; }
  private glow(level: number, at: { x: number; z: number; y: number } = { ...L.at, y: L.y }): void {
    const light = this.light();
    if (!light) return;
    light.visible = level > 0;
    light.material.opacity = level;
    light.position.set(at.x, GROUND.level + at.y, at.z);
  }

  private sees(): boolean {
    const { world, player } = this.host, { who } = this.gabor;
    return world.sees(this.eye.copy(who!.eye), this.chest.set(player.position.x, player.eyeY - K.sight.chest, player.position.z));
  }

  update(dt: number, s: Story4State): void {
    const { host, gabor, seeker: k, senses } = this, { player: { position: p }, player } = host, { who } = gabor;
    // Aki beért a kompresszorházba, annak a karbidfény sem ég tovább.
    if (s.beat !== 'chase' && this.flame >= 0) { this.flame = -1; this.glow(0); }
    if (s.beat !== 'chase' || !who) return;
    this.flicker(dt, p);
    if (this.caught >= 0) { this.fall(dt); return; }
    if (k.state === 'gone') return;
    const { walk } = who;
    senses.dt = dt;
    senses.x = walk.x; senses.z = walk.z;
    senses.yaw = walk.yaw + gabor.swing;
    senses.arrived = walk.path.length === 0 && walk.speed < 0.05;
    const { player: d } = senses, { move } = host;
    d.x = p.x; d.z = p.z;
    d.phone = host.phone.on;
    d.inside = mineRoom(p.x, p.z, p.y) !== undefined && !onDoorstep(p);
    d.gait = player.speed > 0.3 ? (move.crouch ? 'crouch' : move.fast ? 'fast' : 'walk') : undefined;
    const o = stepSeeker(k, senses, this.route);
    if (o.path) walk.path = o.path;
    walk.pace = o.pace;
    who.lookAt = undefined;
    this.follow(dt, o, p);
    for (const act of o.acts) {
      if (act === 'caught') { this.caught = 0; this.moved = false; gabor.hush(); return; }
      if (act === 'flash' && Math.hypot(p.x - L.at.x, p.z - L.at.z) > L.keep) { this.flame = 0; this.burning = false; host.send({ type: 'lamp:seen', lured: false }); }
      if (act === 'lamp') { this.flame = 0; this.burning = true; }
    }
    if ((k.state as Seeker['state']) === 'gone') { host.boards(); return; }
    gabor.show(true);
    const [dx, dz] = [p.x - walk.x, p.z - walk.z], away = Math.abs(turnBetween(walk.yaw + gabor.swing, Math.atan2(dx, dz)));
    gabor.update(dt);
    this.face(dt, o);
    gabor.shine(this.beam, Math.max(0, 1 - away / HALF));
    this.call(dt, s);
  }

  /** Álló helyzetben az egész teste arra fordul, amerre világítania kell. */
  private face(dt: number, o: SeekerOrders): void {
    const { walk } = this.gabor.who!;
    if (!o.face || walk.path.length || walk.speed > 0.05) return;
    const gap = turnBetween(walk.yaw, Math.atan2(o.face.x - walk.x, o.face.z - walk.z)), step = K.sweep.turn * dt;
    walk.yaw += MathUtils.clamp(gap, -step, step);
    walk.turning = Math.abs(gap) > 0.15 ? 1 : 0;
  }
  private follow(dt: number, o: SeekerOrders, p: Point): void {
    const { gabor, seeker } = this, { walk } = gabor.who!, { rate, angle, follow } = K.sweep;
    const wanted = o.stare ? MathUtils.clamp(turnBetween(walk.yaw, Math.atan2(p.x - walk.x, p.z - walk.z)), -angle, angle) : Math.sin(seeker.time * rate) * angle * (o.sweep ? 1 : 0.4);
    gabor.swing = MathUtils.damp(gabor.swing, wanted, follow, dt);
  }

  /** Kedvesen szólongatja. */
  private call(dt: number, s: Story4State): void {
    const i = K.calls.findIndex((at) => s.beatSeconds >= at && s.beatSeconds - dt < at);
    if (i >= 0 && this.seeker.state !== 'leaving') this.say(i);
  }
  private say(i: number): void { this.called = i + 1; this.host.line({ who: 'gabor', name: this.host.name, text: TEXTS4[`chase.${i + 1}`]! }); }
  /** Az ajtó előtt azt mondja, ami az udvaron még nem hangzott el. */
  callNext(): void { if (this.called < K.calls.length) this.say(this.called); }

  private flicker(dt: number, p: Point): void {
    if (this.flame < 0) return;
    this.flame += dt;
    const t = this.flame, wave = 0.86 + 0.14 * Math.sin(t * 13) * Math.sin(t * 5.3);
    if (!this.burning) { this.glow(t < L.flash ? Math.sin((t / L.flash) * Math.PI) ** 0.5 * wave : 0); if (t >= L.flash) this.flame = -1; return; }
    // Dani közeledtére kialszik: az álarcossal itt nem találkozhat.
    if (Math.hypot(p.x - L.at.x, p.z - L.at.z) < L.keep || this.seeker.state === 'leaving') { this.glow(0); this.flame = -1; return; }
    this.glow(Math.min(1, t / 0.6) * wave);
    if (!this.told && t > L.say && !this.host.talking()) { this.told = true; this.host.send({ type: 'lamp:seen', lured: true }); }
  }

  /** Elsötétül, Dani a konténer sarkánál van, Gábor elölről kezdi. */
  private fall(dt: number): void {
    const { host, gabor } = this, t = this.caught += dt, up = K.fade + K.hold;
    this.dark = t < up ? Math.min(1, t / K.fade) : Math.max(0, 1 - (t - up) / K.fade);
    if (t < K.fade) { gabor.update(dt); gabor.shine(this.beam, 1); }
    else if (!this.moved) {
      this.moved = true;
      retry(this.seeker);
      this.start(false);
      gabor.swing = 0;
      host.put(K.corner);
      gabor.update(0);
      gabor.shine(this.beam);
    }
    if (t >= up + K.fade) { this.caught = -1; this.dark = 0; }
  }
}

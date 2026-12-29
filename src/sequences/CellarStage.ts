import { MathUtils, Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import { AUDIO, CELLAR, CHAPTER3, KNOCK_TIMELINE as K, PHONE_LIGHT, TUNNEL as T } from '../config';
import type { AnyStory } from '../core/StoryRunner';
import type { PlayerController } from '../player/PlayerController';
import { isChapter3, type Story3Event, type Story3State } from '../story/chapter3/types';
import { BELOW_THINGS, type BelowThing } from '../world/cellarLayout';
import { alongTunnel, FLOOR_Y, NICHE, sunken, tunnelAt, tunnelFloor } from '../world/cellarPlan';
import type { PhoneLight } from '../world/PhoneLight';
import type { ThingId } from '../world/propLayout';
import { CELLAR_ROOM, roomAt, TUNNEL_ROOM } from '../world/rooms';
import type { World } from '../world/World';
import type { KeyHint } from './AtticStage';

export interface CellarHost {
  readonly world: World;
  readonly audio: AudioEngine;
  readonly player: PlayerController;
  readonly phone: PhoneLight;
  readonly eye: Vector3;
  readonly view: { yaw: number; pitch: number };
  story(): AnyStory;
  send(event: Story3Event): void;
  say(textId: string): void;
  talking(): boolean;
  /** A játékos keze foglalt: nincs célkereszt, és a súgó hallgat. */
  busy(on: boolean): void;
}
/** A telefon gombja, ha Dani a sötétben maradt. */
const PHONE_KEY: KeyHint = [['Q', 'action.lampOn']];
const LISTEN_KEYS: KeyHint = [['E', 'menu.back']];

const { hole, listen: L } = CELLAR, { glasses: G } = CHAPTER3;
/** A kibontott nyílás közepe, kicsit a pince felől. */
const WALL = new Vector3((hole.x0 + hole.x1) / 2, FLOOR_Y + 1.1, CELLAR.room.z1 - 0.15);
/** A pihenőfülke közepe, a pad fölött. */
const REST = new Vector3(NICHE.mouth - T.niche.depth / 2, NICHE.floor + 0.9, NICHE.z);
/** A koppanások a rácson túli sötétből jönnek. */
const KNOCK = { ...tunnelAt(T.dark - 4), y: tunnelFloor(T.dark - 4) + 1 };

/** A 3. fejezet vége (SPEC-3 8.5, 8.6): a pince, a táró, a rács, és ami mögüle felel. */
export class CellarStage {
  private readonly things = new Set<ThingId>();
  private readonly air = { x: 0, y: 0, z: 0 };
  private readonly drop = { x: 0, y: 0, z: 0 };
  private nextDrip = 0;
  private wasBelow = false;
  /** Mióta van lent lekapcsolt telefonnal, másodperc. */
  private dark = 0;
  /** A zárójelenet órája az előző képkockában. */
  private clock = 0;
  /** Mióta hallgatja a csövet, másodperc; negatív, ha nem hallgatózik. */
  private heard = -1;
  private near = 0;
  /** Hová hajol a kamera a csőhöz, és mennyire. */
  readonly camera = { x: L.x, y: L.y, z: L.z };
  readonly pose = { yaw: MathUtils.degToRad(L.yawDeg), pitch: MathUtils.degToRad(L.pitchDeg) };
  blend = 0;

  constructor(private readonly host: CellarHost) {}

  private state(): Story3State | undefined {
    const s = this.host.story();
    return isChapter3(s) ? s : undefined;
  }

  /** Fejezetkezdéskor és betöltéskor. */
  begin(): void {
    this.wasBelow = sunken(this.host.player.position.y);
    this.clock = this.dark = 0;
    this.leave();
    this.nextDrip = AUDIO.drip.min;
    this.host.world.cellar.glint(0);
  }

  /** A fejezeten kívül minden a régi helyén van. */
  leave(): void {
    if (this.heard >= 0) this.quieten(false);
    this.heard = -1;
    this.near = this.blend = 0;
  }

  /** A játékos nem járhat: a csőhöz hajolt. */
  get frozen(): boolean { return this.heard >= 0 || this.near > 0; }

  /** A táró végén csak a telefon fényében látszik, amit meg kell találni: aki lekapcsolta, annak a gomb segít. */
  get keys(): KeyHint | undefined { return this.heard >= 0 ? LISTEN_KEYS : this.dark > CHAPTER3.darkHint ? PHONE_KEY : undefined; }

  targets(): ReadonlySet<ThingId> {
    const { things } = this, s = this.state();
    things.clear();
    if (!s || s.beat === 'glasses' || s.beat === 'end') return things;
    // A cső a megnézése után is cél marad: onnantól hallgatni lehet.
    for (const id of BELOW_THINGS) if (id === 'pipe' || !s.clues.includes(id)) things.add(id);
    return things;
  }

  /** A csövet már látta: a következő művelet a hallgatózás. */
  get listens(): boolean { return this.state()?.clues.includes('pipe') ?? false; }

  use(thing: BelowThing): void {
    if (thing !== 'pipe' || !this.listens) { this.host.send({ type: 'clue:found', id: thing }); return; }
    this.heard = 0;
    this.quieten(true);
    this.host.busy(true);
  }

  /** Bármikor felegyenesedhet. */
  press(code: string): void { if (this.heard >= 0 && (code === 'KeyE' || code === 'Tab' || code === 'Mouse0')) this.rise(); }

  private rise(): void { this.heard = -1; this.quieten(false); }

  /** Hallgatózás közben csak a cső szól. */
  private quieten(on: boolean): void {
    const { audio } = this.host;
    for (const group of ['ambient', 'sfx', 'dry'] as const) audio.setGroup(group, on ? L.hush : 1, L.fade);
    audio.setLoop('pipe_hum', on ? 1 : 0, L.fade);
  }

  /** Odahajol, végighallgatja, felegyenesedik. Az óra csak akkor jár, ha Dani már nem beszél. */
  private listen(dt: number): void {
    const { host } = this, was = this.near;
    if (this.heard >= 0) {
      if (this.near === 1 && !host.talking()) this.heard += dt;
      if (this.heard >= L.time) { this.rise(); host.send({ type: 'pipe:listened' }); }
    }
    this.near = MathUtils.clamp(was + (this.heard >= 0 ? dt : -dt) / L.blendTime, 0, 1);
    this.blend = MathUtils.smoothstep(this.near, 0, 1);
    if (this.near > 0) host.phone.close = this.blend * L.phone;
    if (was > 0 && this.near === 0) host.busy(false);
  }

  update(dt: number): void {
    const s = this.state();
    if (!s) { this.dark = 0; return; }
    const { host } = this, { player: { position: p }, phone, world, eye } = host, deep = sunken(p.y);
    // A lépcsőn lefelé Dani előveszi a telefonját.
    if (deep && !this.wasBelow && !phone.on && s.flags['phone']) { phone.on = true; host.audio.play('light_switch', { at: eye, volume: PHONE_LIGHT.clickVolume }); }
    this.wasBelow = deep;
    this.dark = deep && !phone.on && s.beat !== 'glasses' && s.beat !== 'end' ? this.dark + dt : 0;
    world.cellar.setPhone(phone.on);
    if (!deep || s.beat === 'end') return;

    if (this.frozen) this.listen(dt);
    const room = roomAt(p.x, p.z, p.y), along = room === TUNNEL_ROOM ? alongTunnel(p.x, p.z).s : 0;
    if (this.heard < 0) this.drip(dt, along);
    this.breathe(along);
    if (s.beat === 'open' && p.y < FLOOR_Y + CELLAR.stairs.rise) host.send({ type: 'cellar:entered' });
    else if (s.beat === 'cellar' && !s.flags['wallSeen'] && room === CELLAR_ROOM && !host.talking() && Math.hypot(p.x - WALL.x, p.z - WALL.z) < CHAPTER3.cellar.wall && world.sees(eye, WALL)) host.send({ type: 'cellar:wall' });
    if ((s.beat === 'open' || s.beat === 'cellar') && along > CELLAR.wall * 2) host.send({ type: 'tunnel:entered' });
    if (s.beat === 'tunnel') {
      // Ami a továbbhaladáshoz kell, azt Dani magától is észreveszi, ha a játékos elment mellette.
      if (!host.talking()) for (const [id, at] of [['pipe', T.notice.pipe], ['twoPrints', T.notice.prints]] as const) if (along > at && !s.clues.includes(id)) { host.send({ type: 'clue:found', id }); break; }
      if (!s.flags['nicheSeen'] && !host.talking() && along > T.niche.seen[0] && along < T.niche.seen[1] && world.sees(eye, REST)) host.send({ type: 'niche:seen' });
      this.look(along);
    } else if (s.beat === 'glasses') {
      world.cellar.glint(phone.lit ? 1 : 0);
      const before = this.clock, now = this.clock = s.beatSeconds;
      if (before < G.knock && now >= G.knock) this.knock();
    } else world.cellar.glint(0);
  }

  /** A telefon fénye annál jobban csillan a lencséken, minél inkább feléjük néz. */
  private look(along: number): void {
    const { host } = this, { world, eye, view, phone } = host, at = world.cellar.glasses.object.position;
    const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z, away = Math.hypot(dx, dy, dz), flat = Math.cos(view.pitch);
    const cos = (-Math.sin(view.yaw) * flat * dx + Math.sin(view.pitch) * dy - Math.cos(view.yaw) * flat * dz) / away, angle = MathUtils.radToDeg(Math.acos(MathUtils.clamp(cos, -1, 1)));
    const seen = phone.lit && away < G.reach;
    world.cellar.glint(seen ? 1 - MathUtils.smoothstep(angle, G.glint[1], G.glint[0]) : 0);
    if (seen && angle < G.angleDeg && along > T.length - G.near && !host.talking()) host.send({ type: 'glasses:seen' });
  }

  /** Három ütés, közelebbről, mint eddig bármikor. */
  private knock(): void {
    const { audio, say } = this.host;
    say('caption.knockNear');
    for (let i = 0; i < K.knockCount; i++) { const delay = i * K.knockInterval; audio.play('knock_near', { at: KNOCK, delay }); audio.play('boom_near', { at: KNOCK, delay }); }
  }

  /** Valahol a közelben víz csepeg; a pincében csak a táró felől. */
  private drip(dt: number, along: number): void {
    if ((this.nextDrip -= dt) > 0) return;
    const { min, max, reach } = AUDIO.drip, { drop } = this, s = Math.max(1, along + (Math.random() * 2 - 1) * reach), at = tunnelAt(s, (Math.random() * 2 - 1) * T.clear);
    this.nextDrip = min + Math.random() * (max - min);
    drop.x = at.x; drop.y = tunnelFloor(s) + 0.05; drop.z = at.z;
    this.host.audio.play('drip', { at: drop, volume: AUDIO.drip.soft + Math.random() * (1 - AUDIO.drip.soft), rate: 1 + (Math.random() * 2 - 1) * AUDIO.drip.spread });
  }

  /** A táró levegője a pincében a kibontott falból, bent a mélyből jön. */
  private breathe(along: number): void {
    const { air } = this, s = along + AUDIO.airAhead, at = tunnelAt(along > 0 ? s : 1);
    air.x = at.x; air.y = tunnelFloor(s) + 1; air.z = at.z;
    this.host.audio.moveLoop('tunnel_air', air);
  }
}

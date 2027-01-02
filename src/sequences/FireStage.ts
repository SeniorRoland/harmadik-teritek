import { type Camera, MathUtils, type Mesh, type Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import type { AnyStory } from '../core/StoryRunner';
import { ATTIC, BLAZE, CHAPTER5 as C, DOORS, HOUSE, KEEPSAKES, PHONE_LIGHT, PLACEMENTS, TUNNEL, YARD } from '../config';
import type { PlayerController } from '../player/PlayerController';
import { Choices } from '../ui/Choices';
import type { Plow } from '../world/Plow';
import type { ThingId } from '../world/propLayout';
import { AnnaCall } from './AnnaCall';
import { Speech, type SpeechOutput } from './Speech';
import { StreetScene } from './StreetScene';
import { gazesAt } from './gaze';
import { breathe, choking, smokeBase } from '../story/chapter5/smoke';
import { isChapter5, isGoingDown, RESCUED, type Rescued, type Story5Event, type Story5State } from '../story/chapter5/types';
import { lockBox } from '../world/atticLayout';
import { Blaze, loftSmoke } from '../world/Blaze';
import { Collapse, zoneOf } from '../world/Collapse';
import type { Door } from '../world/Door';
import { tunnelAt, tunnelFloor } from '../world/cellarPlan';
import type { Figure } from '../world/characters/loadFigure';
import { createFuelCan } from '../world/fuelCan';
import type { PhoneLight } from '../world/PhoneLight';
import { aloft, LOFT, OUTSIDE, roomAt } from '../world/rooms';
import { BURNT_DOORS, type World } from '../world/World';

export interface FireHost {
  readonly world: World;
  readonly audio: AudioEngine;
  readonly player: PlayerController;
  readonly phone: PhoneLight;
  readonly view: { yaw: number; pitch: number };
  readonly eye: Vector3;
  readonly subtitles: SpeechOutput;
  /** A hívás alatt a célkereszt és a teendők szünetelnek. */
  busy(on: boolean): void;
  story(): AnyStory;
  send(event: Story5Event): void;
  talking(): boolean;
  steady(): boolean;
  /** Áll az idő: olvas, telefonál vagy választ. */
  paused(): boolean;
  put(at: { x: number; y?: number; z: number; yawDeg: number }): void;
}

const door = (id: string) => DOORS.find((d) => d.id === id)!;
const STUDY = { x: door('study').x, y: 1.1, z: door('study').z }, TABLE = { x: PLACEMENTS.table.x, y: 0.85, z: PLACEMENTS.table.z };
const LIVING_DOOR = { x: door('hall-living').x, y: 1, z: door('hall-living').z }, CELLAR = { x: door('cellar').x, y: 1, z: door('cellar').z };
const LOFT_FIRE = { x: 1.8, y: HOUSE.ceiling + 1, z: 2.7 }, ENTRANCE = { x: 6, y: 1, z: 8.4 }, ROOF = { x: 1.5, y: 6, z: 2 };
const KNOCK = { ...tunnelAt(TUNNEL.dark - 4), y: tunnelFloor(TUNNEL.dark - 4) + 1 };

/** A három menthető tárgy célfelülete, és ahová Dani néz, amikor beszél róla. */
const KEEP: Readonly<Record<Rescued, ThingId>> = { diary: 'chairDiary', envelope: 'envelope', album: 'album' };
const LOOK = {
  diary: { ...ATTIC.seat, y: ATTIC.rise + ATTIC.seat.y }, album: { ...ATTIC.album, y: ATTIC.rise + ATTIC.album.y },
  envelope: { x: (lockBox.x0 + lockBox.x1) / 2, y: ATTIC.rise + lockBox.y1, z: (lockBox.z0 + lockBox.z1) / 2 },
};
const middle = (id: Rescued) => { const [x0, x1, z0, z1] = zoneOf(id).hole; return { x: (x0 + x1) / 2, y: ATTIC.rise, z: (z0 + z1) / 2 }; };

/** Az égő ház (5. fejezet): a füst, a lépések kiváltói, az ajtók, és a fejezet vége. */
export class FireStage {
  blaze: Blaze | undefined;
  /** A padlás beszakadó födéme. */
  collapse: Collapse | undefined;
  /** Mennyire fogyott el a levegője, 0..1. */
  held = 0;
  /** Állva van-e a füstben: a súgó ekkor emeli ki a guggolást. */
  choking = false;
  /** Az ájulás órája; negatív, ha magánál van. */
  private fainting = -1;
  private woken = false;
  private room = '';
  /** Melyik lépés lángjai állják az utat. */
  private beat = '';
  private readonly last = { x: 0, y: 0, z: 0 };
  /** Itt tér magához: az előző helyiség ajtajában. */
  private readonly refuge = { x: 0, y: 0, z: 0 };
  private nextCough = 0;
  private nextCrack = 0;
  private inYard = false;
  private knocks = 0;
  private muffled = -1;

  readonly call: AnnaCall;
  readonly street: StreetScene;
  private readonly speech: Speech;
  private readonly things = new Set<ThingId>();
  private can: Mesh | undefined;
  private steps = 0;
  private calm = 0;
  private roar = 1;

  constructor(private readonly host: FireHost) {
    const { world, audio, eye, send, busy, talking, steady } = host;
    let choices: Choices | undefined;
    this.speech = new Speech(host.subtitles);
    this.call = new AnnaCall({ audio, story: () => this.state(), send, busy, talking, show: (list, selected) => { if (list.length || choices) (choices ??= new Choices()).show(list, selected); } }, this.speech);
    this.street = new StreetScene({ world, audio, eye, steady, left: () => send({ type: 'gabor:left' }) }, this.speech);
  }

  /** Telefonál: nem mehet el, de körülnézhet. */
  get frozen(): boolean { return this.call.active; }
  /** Gábor csak addig van az utcán, amíg el nem hajtott. */
  get needsGabor(): boolean { const s = this.state(); return s?.beat === 'arrive' && !s.flags['gaborLeft']; }
  enterGabor(who: Figure | undefined, plow: Plow): void { if (this.needsGabor) this.street.begin(who, plow); }

  /** A most megnézhető tárgyak; a létra a hívás után nyílik meg. */
  targets(ladder: ReadonlySet<ThingId>): ReadonlySet<ThingId> {
    const { things } = this, s = this.state();
    things.clear();
    if (!s) return things;
    if (s.beat !== 'hall' || s.anna) for (const t of ladder) things.add(t);
    if (this.call.ringing(s)) things.add('phone');
    if (!s.clues.includes('fuelCan')) things.add('fuelCan');
    if (s.beat === 'attic' && !s.rescued && this.room === LOFT) for (const id of RESCUED) things.add(KEEP[id]);
    return things;
  }
  use(thing: ThingId): boolean {
    if (!this.active) return false;
    if (thing === 'fuelCan') this.host.send({ type: 'clue:found', id: thing });
    else if (thing === 'phone') this.call.pickUp();
    else if (thing === 'climbDown' && !this.state()!.rescued) { if (!this.host.talking()) this.host.send({ type: 'down:tried' }); }
    else if (this.keeps(thing)) this.rescue(RESCUED.find((id) => KEEP[id] === thing)!);
    else return false;
    return true;
  }

  /** Az egyik menthető tárgy-e. */
  keeps(thing: ThingId | undefined): boolean { return this.active && RESCUED.some((id) => KEEP[id] === thing); }

  /** Magához veszi: a másik kettő alatt enged a födém. */
  private rescue(id: Rescued): void {
    const { host, collapse } = this, { world, audio } = host;
    if (!collapse || this.state()?.rescued) return;
    host.send({ type: 'thing:rescued', id });
    this.pocket(id);
    collapse.start(id);
    this.block();
    const between = middle(collapse.fallen[0]!);
    for (const { at, rate } of C.collapse.crack) audio.play('beam_crack', { at: between, delay: at, rate });
    world.shadowsDirty = true;
  }

  /** Ami Daninál van, az a helyéről hiányzik. */
  private pocket(id: Rescued | undefined): void {
    const { attic } = this.host.world;
    attic.layDiary(id === 'diary' ? undefined : 'chair');
    attic.box.holdLetter(id === 'envelope');
    attic.album.visible = id !== 'album';
  }

  /** Ahová a lángok és a lyukak nem engednek. */
  private block(): void { this.host.world.setBlaze([...this.blaze!.barriers(this.beat), ...this.collapse!.barriers]); }

  /** A beszakadás: parázs hull, a padló megbillen, a két tárgy a tűzbe zuhan. */
  private sink(dt: number, s: Story5State): void {
    const { collapse, host: { world, audio, send } } = this, { fall, lost } = C.collapse;
    if (!collapse || !s.rescued) return;
    const before = collapse.since;
    if (collapse.update(dt)) world.shadowsDirty = true;
    if (before < fall && collapse.since >= fall) collapse.fallen.forEach((id, i) => audio.play('beam_fall', { at: middle(id), delay: i * 0.22, rate: 1 - i * 0.12 }));
    if (collapse.since >= lost && !s.flags['lost']) send({ type: 'attic:lost' });
  }

  /** A felirat megjelent. Hamis, ha nem ennek a fejezetnek a szereplője mondja. */
  spoke(text: string, who: string | undefined): boolean {
    if (!this.active) return false;
    if (who === 'gabor') { this.street.spoke(text); return true; }
    this.street.hush();
    if (who !== 'anna') return false;
    this.call.spoke(text);
    return true;
  }

  private state(): Story5State | undefined { const s = this.host.story(); return isChapter5(s) ? s : undefined; }
  get active(): boolean { return this.state() !== undefined; }
  get fainted(): boolean { return this.fainting >= 0; }

  /** Fejezetkezdéskor és betöltéskor, mielőtt a történet elindul; a játékos már a helyén áll. */
  begin(story: Story5State): void {
    const { world, player: { position: p }, phone } = this.host;
    this.blaze ??= new Blaze();
    world.object.add(this.blaze.object);
    this.blaze.start();
    this.can ??= createFuelCan(world.surfaces);
    this.blaze.object.add(this.can);
    this.street.leave();
    this.call.begin();
    this.steps = this.calm = 0;
    this.roar = 1;
    this.collapse?.dispose();
    this.collapse = new Collapse(world.attic, this.blaze.uniforms);
    this.pocket(story.rescued);
    if (story.rescued) this.collapse.start(story.rescued, true);
    this.beat = story.beat;
    this.block();
    world.fire.setBlaze(true);
    for (const d of world.doors) {
      if (BURNT_DOORS.includes(d.id)) d.setOpen();
      if (d.id === 'front') d.bolted = false;
      if (d.id === 'cellar' && !d.isOpen) d.shut();
    }
    world.shadowsDirty = true;
    phone.on = true;
    phone.light.distance = BLAZE.phoneDistance;
    phone.close = phone.soft = 0;
    this.held = 0;
    this.choking = this.woken = false;
    this.fainting = -1;
    this.room = roomAt(p.x, p.z, p.y);
    this.note(this.last);
    this.note(this.refuge);
    this.nextCough = C.choke.cough[1];
    this.nextCrack = BLAZE.crack[0];
    this.inYard = this.room !== OUTSIDE || p.z < YARD.gate.z;
    this.knocks = 0;
    this.sound(story.beat);
  }

  leave(): void {
    const { blaze, host: { world, audio, phone } } = this;
    if (!blaze) return;
    phone.light.distance = PHONE_LIGHT.distance;
    this.street.leave();
    this.call.begin();
    this.can?.removeFromParent();
    this.collapse?.dispose();
    this.collapse = undefined;
    world.attic.album.visible = true;
    blaze.dispose();
    this.blaze = undefined;
    world.setBlaze(undefined);
    world.fire.setBlaze(false);
    world.doors.find((d) => d.id === 'study')!.shut();
    world.doors.find((d) => d.id === 'cellar')!.shut();
    world.shadowsDirty = true;
    this.held = 0;
    this.choking = false;
    this.fainting = -1;
    audio.setLoop('blaze_far', 0, 1);
    audio.setLoop('blaze_near', 0, 1);
    audio.setLoop('breath_smoke', 0, 1);
    this.muffle(0);
  }

  /** Amelyik ajtó most nem nyílik, arról Dani mondja meg, miért. */
  refuses(d: Door): boolean {
    const s = this.state();
    if (!s) return false;
    if (BURNT_DOORS.includes(d.id)) return true;
    if (d.id === 'back') { if (!this.host.talking()) this.host.send({ type: 'back:tried' }); return true; }
    if (d.id !== 'cellar' || s.beat === 'cellar') return false;
    if (!this.host.talking()) this.host.send({ type: 'cellar:tried' });
    return true;
  }
  /** Kinyitja a pinceajtót: kulcsra csak az 1. és a 2. fejezetben volt zárva. */
  opens(d: Door): boolean {
    if (d.id !== 'cellar' || this.state()?.beat !== 'cellar' || d.isOpen) return false;
    d.swing(true);
    this.host.audio.play('cellar_door', { at: CELLAR });
    return true;
  }

  update(dt: number): void {
    const s = this.state(), { host } = this, { world, player: { position: p } } = host;
    if (!s || !this.blaze) return;
    this.blaze.steady = host.steady();
    world.cellar.setPhone(host.phone.on);
    this.speech.update(dt);
    this.street.update(dt);
    this.call.update(dt, s);
    this.swell();
    if (s.beat !== this.beat) { this.beat = s.beat; this.block(); this.sound(s.beat); }
    this.sink(dt, s);
    if (s.beat === 'end') { this.finish(s); return; }
    const room = roomAt(p.x, p.z, p.y);
    if (room !== this.room) {
      // Szintváltáskor a létra végén, különben a küszöb túloldalán tér magához.
      if (aloft(p.y) !== aloft(this.last.y)) this.note(this.refuge); else Object.assign(this.refuge, this.last);
      this.room = room;
      this.sound(s.beat);
    }
    this.note(this.last);
    this.breathe(dt, s, room);
    this.triggers(s, room, dt);
    if ((this.nextCrack -= dt) <= 0) this.crack(s, room);
  }

  private note(at: { x: number; y: number; z: number }): void { const { x, y, z } = this.host.player.position; at.x = x; at.y = y; at.z = z; }

  private breathe(dt: number, s: Story5State, room: string): void {
    const { host } = this, { player, audio } = host, { cough, faint, warn } = C.choke;
    if (this.fainting >= 0) {
      this.fainting += dt;
      if (!this.woken && this.fainting >= faint.out + faint.hold) {
        this.woken = true;
        const { x, y, z } = this.refuge;
        host.put({ x, y, z, yawDeg: MathUtils.radToDeg(host.view.yaw) });
        this.held = 0;
        this.note(this.last);
        this.room = roomAt(x, z, y);
        host.send({ type: 'fainted' });
      }
      if (this.fainting >= faint.out + faint.hold + faint.back) this.fainting = -1;
      return;
    }
    const now = { eye: player.eyeY - player.position.y, base: room === OUTSIDE || this.choosing(s, room) ? undefined : room === LOFT && this.collapse!.open > 0 ? loftSmoke(this.collapse!.open) : smokeBase(s.beat, room), towel: false, paused: host.paused() || this.call.active };
    this.choking = choking(now) && !now.paused;
    this.held = breathe(this.held, dt, now);
    audio.setLoop('breath_smoke', MathUtils.smoothstep(this.held, warn, 0.8), 0.4);
    this.muffle(this.held);
    if (this.choking && (this.nextCough -= dt) <= 0) {
      this.nextCough = MathUtils.lerp(cough[1], cough[0], this.held) * (0.8 + Math.random() * 0.4);
      if (!host.talking()) audio.play('cough', { volume: 0.5 + 0.5 * this.held });
    }
    if (this.held < 1) return;
    this.fainting = 0;
    this.woken = false;
  }

  /** Amíg választ, a füst nem számít. */
  private choosing(s: Story5State, room: string): boolean { return room === LOFT && s.beat === 'attic' && !s.rescued; }

  /** Minél kevesebb a levegője, annál tompábban hallja a tüzet. */
  private muffle(held: number): void {
    const step = Math.round(held * 10);
    if (step === this.muffled) return;
    this.muffled = step;
    const [from, to] = C.choke.muffle;
    this.host.audio.setMuffle(held < C.choke.warn ? undefined : MathUtils.lerp(from, to, held));
  }

  private triggers(s: Story5State, room: string, dt: number): void {
    const { host } = this, { world, player: { position: p } } = host;
    if (s.beat === 'arrive') this.arrive(s, room, dt);
    if (s.beat === 'arrive') { if (room !== OUTSIDE) host.send({ type: 'house:entered' }); return; }
    if (room === OUTSIDE) {
      if (p.z < YARD.gate.z) this.inYard = true; else if (this.inYard && p.z > YARD.gate.z + C.gateOut) { this.inYard = false; host.send({ type: 'gate:left' }); }
    } else this.inYard = true;
    if (this.choosing(s, room) && !host.talking() && !host.paused()) {
      for (const id of RESCUED) if (!s.flags[`looked.${id}`] && gazesAt(world, { x: p.x, y: host.player.eyeY, z: p.z }, host.view, LOOK[id], KEEPSAKES.gaze)) { host.send({ type: 'thing:looked', id }); break; }
    }
    if (room === 'hall' && !host.talking()) {
      if (!s.flags['tableSeen'] && this.sees(TABLE, C.sights.near)) host.send({ type: 'table:seen' });
      else if (s.flags['tableSeen'] && !s.clues.includes('studyDoor') && this.sees(STUDY, C.sights.study)) host.send({ type: 'clue:found', id: 'studyDoor' });
    }
    if (s.beat !== 'cellar') return;
    const cellar = world.doors.find((d) => d.id === 'cellar')!;
    if (cellar.angle > 0 && p.y < -C.shutBelow && p.z < 0) {
      cellar.swing(false);
      host.audio.play('cellar_door', { at: CELLAR });
      host.send({ type: 'cellar:shut' });
    }
  }

  /** Feketéből futva érkezik; miután Gábor elhajtott, feltűnik neki a sötét utca. */
  private arrive(s: Story5State, room: string, dt: number): void {
    const { host } = this, { time, every, volume } = C.run, steps = Math.floor(Math.min(s.beatSeconds, time) / every);
    if (steps > this.steps) {
      if (this.steps === 0) host.audio.play('breath', { volume });
      host.audio.play('steps_snow', { volume: volume * (1 - 0.5 * (s.beatSeconds / time)), rate: 1.05 + Math.random() * 0.1 });
    }
    this.steps = steps;
    this.calm = s.flags['gaborLeft'] && room === OUTSIDE && !host.talking() ? this.calm + dt : 0;
    if (!s.flags['streetSeen'] && this.calm > C.gabor.street) host.send({ type: 'street:seen' });
  }

  /** A hívás alatt egyre hangosabb a tűz. */
  private swell(): void {
    const roar = 1 + (C.call.blaze - 1) * Math.min(1, this.call.seconds / C.call.grow);
    if (Math.abs(roar - this.roar) < 0.05 && !(roar === 1 && this.roar !== 1)) return;
    this.roar = roar;
    this.host.audio.setLoop('blaze_near', roar, 0.8);
  }

  private sees(at: { x: number; y: number; z: number }, near: number): boolean {
    const { player: { position: p, eyeY }, view } = this.host, dx = at.x - p.x, dy = at.y - eyeY, dz = at.z - p.z, far = Math.hypot(dx, dy, dz);
    if (far > near) return false;
    const flat = Math.cos(view.pitch), toward = (-Math.sin(view.yaw) * flat * dx + Math.sin(view.pitch) * dy - Math.cos(view.yaw) * flat * dz) / far;
    return toward > Math.cos(MathUtils.degToRad(C.sights.angleDeg)) && !this.host.world.blocked(p.x, p.z, at.x + Math.sign(p.x - at.x) * 0.3, at.z + Math.sign(p.z - at.z) * 0.3, 1);
  }

  /** Hol szól a tűz: kintről a tetőn, bent a legközelebbi lángoknál. */
  private sound(beat: string): void {
    const { audio } = this.host, { room } = this, down = isGoingDown(beat), out = room === OUTSIDE, loft = room === LOFT;
    audio.moveLoop('blaze_near', out ? ROOF : loft ? LOFT_FIRE : down && room === 'hall' ? ENTRANCE : LIVING_DOOR);
    audio.setLoop('blaze_near', out ? 0.7 : 1, 0.8);
    audio.setLoop('blaze_far', out ? 0.8 : loft ? 0.9 : 0.65, 0.8);
  }

  private crack(s: Story5State, room: string): void {
    const [from, to] = BLAZE.crack, { audio } = this.host, at = room === LOFT ? LOFT_FIRE : room === OUTSIDE ? ROOF : isGoingDown(s.beat) ? ENTRANCE : TABLE;
    this.nextCrack = from + Math.random() * (to - from);
    audio.play('beam_crack', { at, volume: 0.6 + Math.random() * 0.4, rate: 0.85 + Math.random() * 0.3 });
  }

  /** A lezárt pinceajtó után már csak a koppanás hallatszik, gyengébben. */
  private finish(s: Story5State): void {
    const { audio } = this.host, { knock, knocks, every, volume } = C.end;
    if (this.knocks === 0) { audio.setLoop('blaze_near', 0.25, 1.5); audio.setLoop('blaze_far', 0, 2.5); audio.setLoop('breath_smoke', 0, 1); this.muffle(0); }
    if (this.knocks === 0 || s.beatSeconds < knock) { this.knocks ||= 1; return; }
    if (this.knocks > 1) return;
    this.knocks = 2;
    audio.setLoop('blaze_near', 0, 0.5);
    for (let i = 0; i < knocks; i++) audio.play('knock_near', { at: KNOCK, volume, delay: i * every });
  }

  /** Mennyire takar a sötét: ájuláskor és a fejezet végén. */
  get dark(): number {
    const { out, hold, back } = C.choke.faint, t = this.fainting;
    if (t >= 0) return t < out + hold ? Math.min(1, t / out) : 1 - MathUtils.smoothstep(t, out + hold, out + hold + back);
    return this.ending?.dark ?? 0.35 * this.held ** 3;
  }

  get ending(): { dark: number; title: boolean; over: boolean } | undefined {
    const s = this.state(), { dark, title, leave } = C.end;
    return s?.beat === 'end' ? { dark: MathUtils.smoothstep(s.beatSeconds, dark[0], dark[1]), title: s.beatSeconds >= title, over: s.beatSeconds >= leave } : undefined;
  }

  /** A látvány egy képkockája, a kamera beállítása után. */
  animate(dt: number, camera: Camera, viewHeight: number): void {
    const s = this.state(), { x, y, z } = camera.position;
    if (s) this.blaze?.update(dt, camera, viewHeight, s.beat, roomAt(x, z, aloft(y) ? y : this.host.player.position.y), this.host.phone.lit, this.collapse);
  }
}

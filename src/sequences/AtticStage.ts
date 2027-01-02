import { MathUtils, type Object3D } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import type { AnyStory } from '../core/StoryRunner';
import { ATTIC, CHAPTER3, HOUSE, KEEPSAKES, LADDER as L, LOCK, PHONE_LIGHT } from '../config';
import type { PlayerController } from '../player/PlayerController';
import type { DiarySaying } from '../story/chapter3/diary';
import { BOX_CODE, DialLock } from '../story/chapter3/box';
import { mayClimb } from '../story/chapter3/machine';
import { isAfterVisit, isChapter3, isHunted, type Story3Event, type Story3State } from '../story/chapter3/types';
import { isChapter5, type Story5Event, type Story5State } from '../story/chapter5/types';
import { Diary } from '../ui/Diary';
import { lockBox } from '../world/atticLayout';
import type { PhoneLight } from '../world/PhoneLight';
import type { Thing3, ThingId } from '../world/propLayout';
import { aloft, isUnderground, LOFT, roomAt } from '../world/rooms';
import type { World } from '../world/World';
import { Floor } from '../world/characters/navigate';
import { climbPath } from './climbPath';
import { COAL_STANDS } from '../world/Footprints';
import { retrace } from './coalTrail';
import { gazesAt } from './gaze';

export interface AtticHost {
  readonly world: World;
  readonly audio: AudioEngine;
  readonly player: PlayerController;
  readonly phone: PhoneLight;
  readonly view: { yaw: number; pitch: number };
  story(): AnyStory;
  send(event: Story3Event | Extract<Story5Event, { type: 'attic:left' }>): void;
  busy(on: boolean): void;
  talking(): boolean;
  steady(): boolean;
  /** Az alak a létrán van: Dani nem mehet le. */
  ladderTaken(): boolean;
  /** Kézbe vesz egy tárgyat, illetve leteszi, ami nála van. */
  inspect(id: 'letter' | 'hearing' | 'girlPhoto' | 'envelope' | 'diary'): void;
  release(): void;
  say(textId: string): void;
  /** A játékos átkerült a ház és a padlás között. */
  moved(upstairs: boolean): void;
}

/** Billentyűk a képernyő szélén: a gomb betűje, és mellette egy szó vagy jel. */

const smooth = (from: number, to: number, v: number) => MathUtils.smoothstep(v, from, to);
const CLICK = { x: ATTIC.box.x, y: ATTIC.rise + lockBox.y0 + LOCK.dial.y, z: lockBox.z0 };
const ALBUM = { ...ATTIC.album, y: ATTIC.rise + ATTIC.album.y }, SEAT = { ...ATTIC.seat, y: ATTIC.rise + ATTIC.seat.y };
const LADDER_AT = { x: L.foot.x, y: 1.6, z: 5.2 };

/** A 3. fejezet eleje: a létra, a mászás, a doboz zárja és a napló. */
export class AtticStage {
  readonly diary = new Diary();
  private lock = new DialLock(LOCK.start);
  /** A mászás ideje, másodperc; negatív, ha nem mászik. */
  private climbing = -1;
  private up = false;
  /** Hol a napló: olvasás után a karosszékre kerül. */
  private seated = false;
  /** A zár közelképe: mennyire van a kamera a doboznál, és merre tart. */
  private near = 0;
  private atBox = false;
  private opened = -1;
  private wheel = 0;
  /** Ami Dani kezében van: a becsukott napló vagy a boríték. */
  private held: 'diary' | 'envelope' | undefined;
  /** Amiről Dani beszél. Ha épp mást mondott, előbb azt fejezi be; `said`: már ezt mondja. */
  private saying: DiarySaying | 'envelope' | undefined;
  private said = false;
  private hintLeft = 0;
  private nextCreak = 0;
  private upstairs = false;
  readonly things = new Set<ThingId>();
  /** Hová kerül a kamera a játékos szeméből, és mennyire. */
  readonly camera = { x: 0, y: 0, z: 0 };
  readonly pose = { yaw: 0, pitch: 0 };
  blend = 0;
  /** A közelkép látószöge; a mászásnál a játékosé marad. */
  fov: number | undefined;

  constructor(private readonly host: AtticHost) {}

  private state(): Story3State | undefined {
    const s = this.host.story();
    return isChapter3(s) ? s : undefined;
  }

  /** Az égő házban a létra még áll, a padlás többi része viszont nem ennek a fejezetnek a dolga. */
  private blaze(): Story5State | undefined {
    const s = this.host.story();
    return isChapter5(s) ? s : undefined;
  }

  get active(): boolean { return this.state() !== undefined; }
  /** A játékos nem járhat: mászik, a zárnál van, vagy olvas. */
  get frozen(): boolean { return this.climbing >= 0 || this.atBox || this.near > 0 || this.diary.isOpen; }
  get holding(): boolean { return this.held !== undefined; }
  get climbs(): boolean { return this.climbing >= 0; }
  /** Dani teste nem látszik. */
  get bodyless(): boolean { return this.climbing >= 0 || this.near > 0; }
  get digits(): readonly number[] { return this.lock.digits; }

  /** Fejezetkezdéskor és betöltéskor; utána hívd a `story.start`-ot. */
  begin({ beat, flags, clues }: Story3State): void {
    const { world, phone } = this.host, after = isAfterVisit({ beat }), open = beat !== 'papers' && beat !== 'attic', doors = world.doors, front = doors.find((d) => d.id === 'front')!, cellar = doors.find((d) => d.id === 'cellar')!;
    this.climbing = this.opened = -1;
    this.near = this.blend = this.hintLeft = this.wheel = 0;
    this.atBox = false;
    this.saying = undefined;
    this.seated = clues.includes('confession');
    this.letGo();
    world.papers.show(true);
    this.lock = new DialLock(open ? BOX_CODE : LOCK.start);
    world.attic.box.set(this.lock.digits, open);
    world.ladder.set(flags['ladder'] === true);
    // Dani a látogatás után kulcsra zárta; az álarcos után nyitva áll a pinceajtó, és a szék a helyén.
    front.shut();
    front.bolted = !after;
    if (after) cellar.setOpen(); else cellar.shut();
    world.props.chair.set(after);
    if (after) retrace(world.coalPrints, new Floor()); else world.coalPrints.clear();
    world.shadowsDirty = true;
    this.syncPlace();
    const { x, y, z } = this.host.player.position;
    phone.on = this.upstairs || isUnderground(roomAt(x, z, y));
  }

  /** Az 5. fejezet elején: a létra lent, a ládika nyitva, minden más ott, ahol Dani hagyta. */
  beginBlaze(): void {
    const { world } = this.host;
    this.climbing = this.opened = -1;
    this.near = this.blend = this.hintLeft = 0;
    this.atBox = false;
    this.saying = undefined;
    this.seated = true;
    this.letGo();
    world.papers.show(true);
    this.lock = new DialLock(BOX_CODE);
    world.attic.box.set(BOX_CODE, true);
    world.ladder.set(true);
    world.props.chair.set(true);
    this.syncPlace();
  }

  /** A fejezeten kívül minden a régi helyén van. */
  leave(): void {
    const { world, phone } = this.host;
    this.saying = undefined;
    this.seated = false;
    this.letGo();
    this.climbing = -1;
    this.near = this.blend = phone.close = phone.soft = 0;
    this.atBox = phone.on = false;
    world.papers.show(false);
    world.ladder.set(false);
    world.doors.find((d) => d.id === 'front')!.bolted = false;
    world.doors.find((d) => d.id === 'cellar')!.shut();
    world.props.chair.set(false);
    world.coalPrints.clear();
    this.syncPlace();
  }

  /** A most megnézhető tárgyak. */
  targets(): ReadonlySet<ThingId> {
    const { things } = this, s = this.state(), five = this.blaze(), { world } = this.host, { ladder } = world;
    things.clear();
    if (five) { if (this.upstairs ? five.beat === 'attic' : five.beat === 'hall') things.add(this.upstairs ? 'climbDown' : 'climb'); return things; }
    if (!s) return things;
    const hunted = isHunted(s);
    if (this.upstairs) {
      if (!this.host.ladderTaken()) things.add('climbDown');
      if (hunted) return things;
      if (!s.clues.includes('helmet')) things.add('helmet');
      if (s.beat === 'attic') things.add('box');
      if (s.beat === 'diary' || isAfterVisit(s)) things.add(this.seated ? 'chairDiary' : 'diary').add('envelope');
      return things;
    }
    if (!hunted) things.add('phone').add('girl').add('letter').add('hearing');
    // A naptárt a napló után érdemes még egyszer megnézni.
    if (!hunted && (!s.clues.includes('calendar') || (s.clues.includes('diary') && !s.flags['calendarRead']))) things.add('calendar');
    if (isAfterVisit(s) && world.props.chair.up && !s.clues.includes('chairUp')) things.add('chairUp');
    if (isAfterVisit(s)) for (const id of COAL_STANDS) if (world.coalPrints.has(id) && !s.clues.includes(id)) things.add(id);
    if (ladder.ready) things.add('climb'); else if (!ladder.moving) things.add('ladder');
    return things;
  }

  use(thing: Thing3): void {
    const { host } = this, { world, audio } = host;
    switch (thing) {
      case 'girl': host.inspect('girlPhoto'); break;
      case 'letter': case 'hearing': host.inspect(thing); audio.play('page', { volume: 0.5 }); break;
      case 'ladder':
        // Előbb idelent keres; ha épp beszél, nem vág a szavába.
        if (!mayClimb(this.state()!)) { if (!host.talking()) host.send({ type: 'ladder:tried' }); break; }
        world.ladder.pull();
        audio.play('ladder', { at: LADDER_AT });
        host.send({ type: 'ladder:pulled' });
        break;
      case 'climb': case 'climbDown':
        this.climbing = 0;
        this.up = thing === 'climb';
        host.busy(true);
        break;
      case 'box':
        this.atBox = true;
        host.send({ type: 'box:seen' });
        host.busy(true);
        break;
      case 'diary': case 'chairDiary': case 'envelope':
        this.held = thing === 'envelope' ? thing : 'diary';
        host.inspect(this.held);
        if (thing !== 'envelope') world.attic.layDiary(undefined);
        world.attic.box.holdLetter(thing === 'envelope');
        audio.play('page', { volume: 0.5 });
        if (thing === 'envelope') this.tell('envelope');
        break;
      case 'helmet': case 'chairUp': case 'calendar': case 'coalGirl': case 'coalFront': host.send({ type: 'clue:found', id: thing }); break;
    }
  }

  press(code: string): void {
    const leave = code === 'KeyE' || code === 'Tab', { diary, host } = this;
    // A borítékot addig tartja, amíg beszél róla.
    if (this.held === 'envelope') return;
    if (this.held === 'diary') {
      if (code === 'KeyE') this.openDiary(); else if (code === 'Tab') this.putBack();
      return;
    }
    if (diary.isOpen) {
      if (code === 'Tab') this.putBack();
      else if (code === 'KeyE' || code === 'Mouse0') this.choose(code === 'Mouse0');
      else if (code === 'KeyD' || code === 'ArrowRight') this.leaf(1);
      else if (code === 'KeyA' || code === 'ArrowLeft') this.leaf(-1);
      return;
    }
    if (!this.atBox || this.lock.open) return;
    if (leave) this.atBox = false;
    else if (code === 'KeyD' || code === 'ArrowRight') this.step(1);
    else if (code === 'KeyA' || code === 'ArrowLeft') this.step(-1);
    else if (code === 'KeyW' || code === 'ArrowUp') this.roll(1);
    else if (code === 'KeyS' || code === 'ArrowDown') this.roll(-1);
    else if (code === 'KeyQ') host.phone.on = !host.phone.on;
  }

  /** Görgő: a zárnál a tárcsát forgatja, a naplóban lapoz. */
  scroll(delta: number): void {
    this.wheel = Math.sign(delta) === Math.sign(this.wheel) ? this.wheel + delta : delta;
    if (Math.abs(this.wheel) < LOCK.wheelStep) return;
    const by = Math.sign(this.wheel);
    this.wheel = 0;
    if (this.diary.isOpen) this.leaf(by); else if (this.atBox) this.roll(-by);
  }

  private step(by: number): void { if (this.lock.move(by)) this.host.audio.play('dial_click', { at: CLICK, volume: 0.35, rate: 0.8 }); }

  private roll(by: number): void {
    if (!this.lock.turn(by)) return;
    const { audio, send } = this.host;
    audio.play('dial_click', { at: CLICK });
    if (!this.lock.open) return;
    this.opened = 0;
    audio.play('box_open', { at: CLICK, delay: 0.12 });
    send({ type: 'box:opened' });
  }

  private leaf(by: number): void {
    if (this.saying || !this.diary.turn(by)) return;
    this.host.audio.play('page');
  }

  private openDiary(): void {
    const { host } = this;
    this.held = undefined;
    host.release();
    host.busy(true);
    this.diary.open();
    if (this.saying && this.saying !== 'envelope') this.diary.speaking(this.saying);
    host.audio.play('page');
  }

  /** A mutató alatti bejegyzésről beszél, vagy kattintásra lapoz. */
  private choose(click: boolean): void {
    const spot = this.diary.pick();
    if (spot === 'back' || spot === 'next') { if (click) this.leaf(spot === 'next' ? 1 : -1); return; }
    if (!spot || this.saying) return;
    this.diary.speaking(spot);
    this.tell(spot);
  }

  /** Ami nála van, visszakerül a ládikába; a végigolvasott napló a karosszékre. */
  private putBack(): void {
    const { host, diary } = this, wasOpen = diary.isOpen;
    if (wasOpen && this.state()?.clues.includes('confession')) { this.seated = true; host.world.shadowsDirty = true; }
    this.letGo();
    host.audio.play('page', { volume: 0.5 });
    if (wasOpen) host.busy(false);
  }

  private letGo(): void {
    const { attic } = this.host.world;
    this.diary.close();
    if (this.held) { this.held = undefined; this.host.release(); }
    attic.layDiary(this.seated ? 'chair' : 'box');
    attic.box.holdLetter(false);
  }

  private tell(what: DiarySaying | 'envelope'): void { this.saying = what; this.said = false; }

  update(dt: number): void {
    const s = this.state(), { host } = this, { world, audio } = host;
    if (!s && !this.blaze()) return;
    if (this.climbing >= 0) this.climb(dt);
    this.approach(dt);
    if (this.upstairs) {
      const { digits, selected, open } = this.lock;
      if (world.attic.box.update(dt, digits, this.atBox && !open ? selected : -1, open)) world.shadowsDirty = true;
      if ((this.nextCreak -= dt) <= 0) {
        // Valahol a tető alatt, nem mindig ugyanott.
        const { min, max } = ATTIC.creak;
        this.nextCreak = min + Math.random() * (max - min);
        audio.play('roof_creak', { at: { x: 1 + Math.random() * (HOUSE.width - 2), y: ATTIC.rise + 2, z: HOUSE.depth / 2 + (Math.random() - 0.5) * 4 }, volume: 0.6 + Math.random() * 0.4 });
      }
    }
    if (s) { this.speak(s); this.glance(s); }
    this.hintLeft = Math.max(0, this.hintLeft - dt);
    this.syncPlace();
  }

  /** Egyszerre egy dologról beszél: megvárja az előző mondatát, és közben nem lehet lapozni. Ha végzett a borítékkal, visszateszi. */
  private speak(s: Story3State): void {
    const { host, saying: what, diary } = this;
    if (!what || host.talking()) return;
    if (this.said) {
      this.saying = undefined;
      if (what === 'envelope') this.putBack(); else diary.speaking(undefined);
      return;
    }
    this.said = true;
    if (what === 'silence' || what === 'dani') {
      if (s.beat === 'diary' && !s.flags[what]) host.send({ type: 'diary:remark', id: what }); else host.say(`diary.${what}`);
    } else if (s.clues.includes(what)) host.say(`clue.${what}.say`);
    else {
      if (what === 'confession') {
        if (!host.steady()) diary.photograph();
        host.audio.play('light_switch', { at: CLICK, volume: 0.6, rate: 1.5 });
      }
      host.send({ type: 'clue:found', id: what });
    }
  }

  /** A családi albumra elég rápillantani. */
  private glance(s: Story3State): void {
    const { host } = this, { player, view, world } = host;
    if (!this.upstairs || s.flags['albumSeen'] || isHunted(s) || this.frozen || this.held || host.talking()) return;
    const { x, z } = player.position;
    if (gazesAt(world, { x, y: player.eyeY, z }, view, ALBUM, KEEPSAKES.gaze)) host.send({ type: 'album:seen' });
  }

  /** A kamera a zárhoz megy, vagy vissza. */
  private approach(dt: number): void {
    if (this.climbing >= 0) return;
    if (this.opened >= 0) {
      this.opened += dt;
      if (this.opened >= LOCK.opened) { this.opened = -1; this.atBox = false; }
    }
    const was = this.near, { camera, pose } = this, { back, up, pitchDeg } = LOCK.camera;
    this.near = MathUtils.clamp(was + (this.atBox ? dt : -dt) / LOCK.blendTime, 0, 1);
    this.blend = smooth(0, 1, this.near);
    this.fov = LOCK.camera.verticalFovDeg;
    this.host.phone.close = this.blend;
    this.soften(dt);
    camera.x = CLICK.x; camera.y = CLICK.y + up; camera.z = CLICK.z - back;
    pose.yaw = Math.PI;
    pose.pitch = MathUtils.degToRad(pitchDeg);
    if (was > 0 && this.near === 0) this.host.busy(false);
  }

  /** A ládikát közelről nézve visszafogja a fényt: a papír különben kiégne, és nem látszana rajta az írás. */
  private soften(dt: number): void {
    const { player: { position: { x, z }, eyeY }, view, phone } = this.host, { from, to, apart, follow } = PHONE_LIGHT.soft;
    const at = this.held === 'diary' && this.seated ? SEAT : CLICK, dx = at.x - x, dy = at.y - eyeY, dz = at.z - z, far = Math.hypot(dx, dy, dz);
    const toward = (-Math.sin(view.yaw) * Math.cos(view.pitch) * dx + Math.sin(view.pitch) * dy - Math.cos(view.yaw) * Math.cos(view.pitch) * dz) / far;
    const wanted = this.upstairs ? (1 - MathUtils.smoothstep(far, to, from)) * (this.held ? 1 : MathUtils.smoothstep(toward, apart[0], apart[1])) : 0;
    phone.soft = MathUtils.damp(phone.soft, wanted, follow, dt);
  }

  /** Vezetett mászás, megszakítás nélkül: a létrához lép, a fokokon végigmegy a nyíláson át, és a másik szinten leszáll róla. */
  private climb(dt: number): void {
    const { time, reach, steps } = L.climb, { host, camera, pose, up } = this;
    const progress = (at: number) => { const k = smooth(reach / 2, 1 - reach / 2, at / time); return up ? k : 1 - k; };
    // `h`: mennyire van fent.
    const before = progress(this.climbing), h = progress(this.climbing += dt), t = this.climbing / time;
    if (Math.floor(before * steps * 2) !== Math.floor(h * steps * 2)) host.audio.play('steps_plank', { volume: 0.5, rate: 1.15 });
    this.fov = undefined;
    this.blend = smooth(0, reach, t) * (1 - smooth(1 - reach, 1, t));
    climbPath(h, up, camera, pose);
    // A szem átért a nyíláson: onnantól a másik szinten van.
    if (this.upstairs !== up && aloft(camera.y) === up) this.swap();
    if (t < 1) return;
    this.climbing = -1;
    this.blend = this.near = 0;
    host.busy(false);
  }

  private swap(): void {
    const { host, up } = this, { top, foot } = L;
    if (up) host.player.teleport(top.x, top.z, ATTIC.rise); else host.player.teleport(foot.x, foot.z);
    host.view.yaw = up ? MathUtils.degToRad(top.yawDeg) : 0;
    host.view.pitch = 0;
    this.syncPlace();
    if (this.blaze()) { host.send({ type: up ? 'attic:entered' : 'attic:left' }); return; }
    if (!up) return;
    const first = !this.state()?.flags['phone'];
    host.phone.on = true;
    if (first) this.hintLeft = L.hint;
    this.nextCreak = ATTIC.creak.min / 2;
    host.send({ type: 'attic:entered' });
  }

  private syncPlace(): void {
    const { x, y, z } = this.host.player.position, up = roomAt(x, z, y) === LOFT;
    if (up === this.upstairs) return;
    this.upstairs = up;
    this.host.moved(up);
  }

  /** Dani maga is lekapcsolta: nem kell tovább a segítség. */
  phoneUsed(): void { this.hintLeft = 0; }

  /** A zárat forgatja; a csukott naplót tartja a kezében. */
  get dialing(): boolean { return this.atBox && !this.lock.open; }
  get holdsDiary(): boolean { return this.held === 'diary'; }
  /** Most ismerkedik a telefon lámpájával. */
  get phoneDue(): boolean { return this.hintLeft > 0; }

  /** A fejezet vége vágás: rögtön fekete a kép. Látszik-e már a cím, és vége van-e. */
  get ending(): { dark: number; title: boolean; over: boolean } | undefined {
    const s = this.state(), { title, leave } = CHAPTER3.end;
    return s?.beat === 'end' ? { dark: 1, title: s.beatSeconds >= title, over: s.beatSeconds >= leave } : undefined;
  }

  /** Ami csak a padláson látszik: a fejezet elején, a fekete kép alatt kell előkészíteni. */
  get object(): Object3D { return this.host.world.attic.object; }
}

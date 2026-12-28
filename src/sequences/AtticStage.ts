import { MathUtils, type Object3D } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import type { AnyStory } from '../core/StoryRunner';
import { ATTIC, CHAPTER3, DIARY_UI, HOUSE, LADDER as L, LOCK, PLAYER } from '../config';
import type { PlayerController } from '../player/PlayerController';
import { DIARY } from '../story/chapter3/diary';
import { BOX_CODE, DialLock } from '../story/chapter3/box';
import { type Clue3Id, isChapter3, isHunted, type Story3Event, type Story3State } from '../story/chapter3/types';
import { Diary } from '../ui/Diary';
import { lockBox } from '../world/atticLayout';
import type { PhoneLight } from '../world/PhoneLight';
import type { Thing3, ThingId } from '../world/propLayout';
import { LOFT, roomAt } from '../world/rooms';
import type { World } from '../world/World';

export interface AtticHost {
  readonly world: World;
  readonly audio: AudioEngine;
  readonly player: PlayerController;
  readonly phone: PhoneLight;
  readonly view: { yaw: number; pitch: number };
  story(): AnyStory;
  send(event: Story3Event): void;
  busy(on: boolean): void;
  talking(): boolean;
  steady(): boolean;
  /** Az alak a létrán van: Dani nem mehet le. */
  ladderTaken(): boolean;
  /** Kézbe veszi a kislány képét. */
  inspectGirl(): void;
  /** A játékos átkerült a ház és a padlás között. */
  moved(upstairs: boolean): void;
}

/** Billentyűk a képernyő szélén: a gomb betűje, és mellette egy szó vagy jel. */
export type KeyHint = readonly (readonly [key: string, word: string])[];
const LOCK_KEYS: KeyHint = [['A', '◀\uFE0E'], ['D', '▶\uFE0E'], ['W', '▲\uFE0E'], ['S', '▼\uFE0E'], ['E', 'menu.back']];
const PHONE_KEY: KeyHint = [['Q', 'action.lampOff']];

const smooth = (from: number, to: number, v: number) => MathUtils.smoothstep(v, from, to);
const HATCH = { x: L.foot.x, z: (ATTIC.hatch.z0 + ATTIC.hatch.z1) / 2 };
const CLICK = { x: ATTIC.x + ATTIC.box.x, y: lockBox.y0 + LOCK.dial.y, z: lockBox.z0 };
const LADDER_AT = { x: L.foot.x, y: 1.6, z: 5.2 };

/** A 3. fejezet eleje: a létra, a mászás, a doboz zárja és a napló. */
export class AtticStage {
  readonly diary = new Diary();
  private lock = new DialLock(LOCK.start);
  /** A mászás ideje, másodperc; negatív, ha nem mászik. */
  private climbing = -1;
  private up = false;
  /** A zár közelképe: mennyire van a kamera a doboznál, és merre tart. */
  private near = 0;
  private atBox = false;
  private opened = -1;
  private wheel = 0;
  /** Mióta nézi ezt az oldalpárt. */
  private reading = 0;
  /** Elolvasott lap nyoma, amelyről Dani még nem beszélt, mert épp mást mondott. */
  private readonly unsaid = new Set<Clue3Id>();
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
  /** A kép elsötétülése a mászás közepén. */
  dark = 0;

  constructor(private readonly host: AtticHost) {}

  private state(): Story3State | undefined {
    const s = this.host.story();
    return isChapter3(s) ? s : undefined;
  }

  get active(): boolean { return this.state() !== undefined; }
  /** A játékos nem járhat: mászik, a zárnál van, vagy olvas. */
  get frozen(): boolean { return this.climbing >= 0 || this.atBox || this.near > 0 || this.diary.isOpen; }
  get climbs(): boolean { return this.climbing >= 0; }
  /** Dani teste nem látszik. */
  get bodyless(): boolean { return this.climbing >= 0 || this.near > 0; }
  get digits(): readonly number[] { return this.lock.digits; }

  /** Fejezetkezdéskor és betöltéskor; utána hívd a `story.start`-ot. */
  begin({ beat, flags }: Story3State): void {
    const { world, phone } = this.host, after = beat === 'open' || beat === 'end', open = beat !== 'papers' && beat !== 'attic', doors = world.doors, front = doors.find((d) => d.id === 'front')!, cellar = doors.find((d) => d.id === 'cellar')!;
    this.climbing = this.opened = -1;
    this.near = this.blend = this.dark = this.hintLeft = this.wheel = 0;
    this.atBox = false;
    this.diary.close();
    this.unsaid.clear();
    this.lock = new DialLock(open ? BOX_CODE : LOCK.start);
    world.attic.box.set(this.lock.digits, open);
    world.attic.box.holdDiary(false);
    world.ladder.set(flags['ladder'] === true);
    // Dani a látogatás után kulcsra zárta; az álarcos után nyitva áll a pinceajtó, és a szék a helyén.
    front.shut();
    front.bolted = !after;
    if (after) cellar.setOpen(); else cellar.shut();
    world.props.chair.set(after);
    world.shadowsDirty = true;
    this.syncPlace();
    phone.on = this.upstairs;
  }

  /** A fejezeten kívül minden a régi helyén van. */
  leave(): void {
    const { world, phone } = this.host;
    this.diary.close();
    this.climbing = -1;
    this.near = this.blend = this.dark = phone.close = 0;
    this.atBox = phone.on = false;
    world.ladder.set(false);
    world.doors.find((d) => d.id === 'front')!.bolted = false;
    world.doors.find((d) => d.id === 'cellar')!.shut();
    world.props.chair.set(false);
    this.syncPlace();
  }

  /** A most megnézhető tárgyak. */
  targets(): ReadonlySet<ThingId> {
    const { things } = this, s = this.state(), { world } = this.host, { ladder } = world;
    things.clear();
    if (!s) return things;
    const hunted = isHunted(s);
    if (this.upstairs) {
      if (!this.host.ladderTaken()) things.add('climbDown');
      if (hunted) return things;
      if (!s.clues.includes('helmet')) things.add('helmet');
      if (s.beat === 'attic') things.add('box');
      if (s.beat === 'diary' || s.beat === 'open') { things.add('diary'); if (!s.clues.includes('envelope')) things.add('envelope'); }
      return things;
    }
    if (!hunted) things.add('phone').add('girl');
    if (s.beat === 'open' && world.props.chair.up && !s.clues.includes('chairUp')) things.add('chairUp');
    if (ladder.ready) things.add('climb'); else if (!ladder.moving) things.add('ladder');
    return things;
  }

  use(thing: Thing3): void {
    const { host } = this, { world, audio } = host;
    switch (thing) {
      case 'girl': host.inspectGirl(); break;
      case 'ladder':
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
      case 'diary':
        this.diary.open();
        this.reading = 0;
        world.attic.box.holdDiary(true);
        audio.play('page');
        host.busy(true);
        break;
      case 'helmet': case 'envelope': case 'chairUp': host.send({ type: 'clue:found', id: thing }); break;
    }
  }

  press(code: string): void {
    const leave = code === 'KeyE' || code === 'Tab', { diary, host } = this;
    if (diary.isOpen) {
      if (leave) this.closeDiary();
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
    if (!this.diary.turn(by)) return;
    this.reading = 0;
    this.host.audio.play('page');
  }

  private closeDiary(): void {
    this.diary.close();
    this.host.world.attic.box.holdDiary(false);
    this.host.audio.play('page', { volume: 0.7 });
    this.host.busy(false);
  }

  update(dt: number): void {
    const s = this.state(), { host } = this, { world, audio } = host;
    if (!s) return;
    if (this.climbing >= 0) this.climb(dt);
    this.approach(dt);
    if (this.upstairs) {
      const { digits, selected, open } = this.lock;
      if (world.attic.box.update(dt, digits, this.atBox && !open ? selected : -1, open)) world.shadowsDirty = true;
      if ((this.nextCreak -= dt) <= 0) {
        // Valahol a tető alatt, nem mindig ugyanott.
        const { min, max } = ATTIC.creak;
        this.nextCreak = min + Math.random() * (max - min);
        audio.play('roof_creak', { at: { x: ATTIC.x + 1 + Math.random() * (HOUSE.width - 2), y: 2, z: HOUSE.depth / 2 + (Math.random() - 0.5) * 4 }, volume: 0.6 + Math.random() * 0.4 });
      }
    }
    if (this.diary.isOpen) this.read(dt, s);
    this.speak(s);
    this.hintLeft = Math.max(0, this.hintLeft - dt);
    this.syncPlace();
  }

  /** Amit elég ideig nézett, arról Dani beszél. */
  private read(dt: number, s: Story3State): void {
    const { host, diary } = this, { remark, clue } = DIARY[diary.page]!;
    this.reading += dt;
    const needed = clue === 'confession' ? DIARY_UI.last : DIARY_UI.read;
    if (s.beat !== 'diary' || this.reading < needed) return;
    if (clue && !s.clues.includes(clue)) {
      if (clue === 'confession' && !this.unsaid.has(clue)) {
        if (!host.steady()) diary.photograph();
        host.audio.play('light_switch', { at: CLICK, volume: 0.6, rate: 1.5 });
      }
      this.unsaid.add(clue);
    } else if (remark && !s.flags[remark] && !host.talking()) host.send({ type: 'diary:remark', id: remark });
  }

  /** Egyszerre egy nyomról beszél, akkor is, ha a játékos közben továbblapozott. */
  private speak(s: Story3State): void {
    if (this.unsaid.size === 0 || this.host.talking()) return;
    const [clue] = this.unsaid;
    this.unsaid.delete(clue!);
    if (!s.clues.includes(clue!)) this.host.send({ type: 'clue:found', id: clue! });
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
    camera.x = CLICK.x; camera.y = CLICK.y + up; camera.z = CLICK.z - back;
    pose.yaw = Math.PI;
    pose.pitch = MathUtils.degToRad(pitchDeg);
    if (was > 0 && this.near === 0) this.host.busy(false);
  }

  /** Vezetett mászás: a létrához lép, elindul, sötétben fordul át, és a másik szinten feláll. */
  private climb(dt: number): void {
    const { time, black, step, up, in: inward, bob, steps } = L.climb, { host, camera, pose } = this, before = this.climbing / time;
    this.climbing += dt;
    const t = this.climbing / time;
    if (before < step && t >= step) this.swap();
    if (Math.floor(before * steps * 2) !== Math.floor(t * steps * 2) && t < 1) host.audio.play('steps_plank', { volume: 0.5, rate: 1.15 });
    this.dark = Math.min(smooth(black[0], black[1], t), 1 - smooth(black[2], black[3], t));
    this.fov = undefined;
    const sway = bob * Math.sin(t * steps * Math.PI * 2), first = t < step, below = this.up === first, k = first ? smooth(0, step, t) : smooth(step, 1, t);
    this.blend = first ? smooth(0, 0.16, t) : 1 - smooth(0.62, 1, t);
    pose.yaw = 0;
    // Lent a létra aljánál, fent a nyílásban van; `h`: mennyire jutott fel.
    const h = this.up ? k : 1 - k;
    if (below) {
      camera.x = L.foot.x; camera.y = PLAYER.eyeHeight + up * h + sway; camera.z = L.foot.z - inward * h;
      pose.pitch = MathUtils.degToRad(first ? 38 * (1 - k * 0.4) : 18 * (1 - k));
    } else {
      camera.x = ATTIC.x + HATCH.x; camera.y = 0.3 + 1.1 * h + sway; camera.z = HATCH.z + 0.25;
      pose.pitch = MathUtils.degToRad(first ? -40 * k : 8 * (1 - k));
    }
    if (t < 1) return;
    this.climbing = -1;
    this.blend = this.dark = this.near = 0;
    host.busy(false);
  }

  private swap(): void {
    const { host, up } = this, { top, foot } = L;
    host.player.teleport(up ? ATTIC.x + top.x : foot.x, up ? top.z : foot.z);
    host.view.yaw = up ? MathUtils.degToRad(top.yawDeg) : 0;
    host.view.pitch = 0;
    this.syncPlace();
    if (!up) return;
    const first = !this.state()?.flags['phone'];
    host.phone.on = true;
    if (first) this.hintLeft = L.hint;
    this.nextCreak = ATTIC.creak.min / 2;
    host.send({ type: 'attic:entered' });
  }

  private syncPlace(): void {
    const { x, z } = this.host.player.position, up = roomAt(x, z) === LOFT;
    if (up === this.upstairs) return;
    this.upstairs = up;
    this.host.moved(up);
  }

  /** Dani maga is lekapcsolta: nem kell tovább a segítség. */
  phoneUsed(): void { this.hintLeft = 0; }

  /** Ami most a képernyő szélén áll. */
  get keys(): KeyHint | undefined {
    if (this.atBox && !this.lock.open) return LOCK_KEYS;
    return this.hintLeft > 0 && this.climbing < 0 && !this.diary.isOpen ? PHONE_KEY : undefined;
  }

  /** A fejezet vége: mennyire fekete a kép, látszik-e a cím, és vége van-e. */
  get ending(): { dark: number; title: boolean; over: boolean } | undefined {
    const s = this.state(), { fade, title, leave } = CHAPTER3.end;
    return s?.beat === 'end' ? { dark: smooth(0, fade, s.beatSeconds), title: s.beatSeconds >= title, over: s.beatSeconds >= leave } : undefined;
  }

  /** Ami csak a padláson látszik: a fejezet elején, a fekete kép alatt kell előkészíteni. */
  get object(): Object3D { return this.host.world.attic.object; }
}

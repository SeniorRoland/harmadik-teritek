import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER3, CHAPTER4 as C, GROUND, LOCK, MINE as M, SPEAKERS } from '../config';
import type { AnyStory } from '../core/StoryRunner';
import type { PlayerController } from '../player/PlayerController';
import { isForged, LAMP_ROWS } from '../story/chapter4/puzzles/lampBook';
import { CHAMBERS, judgeChamber } from '../story/chapter4/puzzles/mineMap';
import { SWITCH_IDS, type SwitchId, turn } from '../story/chapter4/puzzles/power';
import type { TapeSpeaker } from '../story/chapter4/puzzles/tape';
import { THEORIES, theoryOf } from '../story/chapter4/puzzles/theory';
import { TEXTS4 } from '../story/chapter4/texts.hu';
import { type Beat4Id, isChapter4, type Story4Event, type Story4State } from '../story/chapter4/types';
import { Choices } from '../ui/Choices';
import type { KeyMode } from '../ui/keyHints';
import { LedgerView } from '../ui/LedgerView';
import type { SpokenLine } from '../ui/Subtitles';
import type { Door } from '../world/Door';
import type { MineSpot } from '../world/mine/pieces';
import { COMPRESSOR_ROOM, CONTAINER_ROOM, DISPATCH_ROOM, mineRoad, mineRoom, PLANT_ROOM } from '../world/mine/plan';
import type { PhoneLight } from '../world/PhoneLight';
import type { World } from '../world/World';
import { PumpsScene } from './PumpsScene';
import { Recorder } from './Recorder';

export interface MineHost {
  readonly world: World;
  readonly audio: AudioEngine;
  readonly player: PlayerController;
  readonly phone: PhoneLight;
  story(): AnyStory;
  send(event: Story4Event): void;
  talking(): boolean;
  busy(on: boolean): void;
  /** Merre néz a játékos, radiánban. */
  yaw(): number;
  /** Nyomva van-e a nagyítás gombja. */
  zooming(): boolean;
  /** A bányászkép hátlapja. */
  photoBack(): HTMLCanvasElement | undefined;
  /** Balra vagy jobbra nyomja-e a billentyűt: −1, 0, 1. */
  axis(): number;
  say(textId: string): void;
  line(line: SpokenLine): void;
  /** A következő feliratra lép. */
  skip(): void;
  /** Villódzás nélkül. */
  steady(): boolean;
  /** Az udvari lámpa be- vagy kikapcsolása. */
  yardLamp(on: boolean): void;
}

const { wanderer: W, sights: S } = C, { gate: G, plant: P } = M;
const isSwitch = (spot: MineSpot): spot is `switch:${SwitchId}` => spot.startsWith('switch:');
/** Eddig Gábor a konténerben ül. */
const BEFORE_PUMPS: readonly Beat4Id[] = ['road', 'yard', 'lamps', 'dispatch'];
const SEAL_COS = Math.cos((S.sealAngleDeg * Math.PI) / 180);
const seal = M.doors.find((d) => d.id === 'mine-dispatch')!;
/** Ennyivel a kapun belül már az udvaron jár, illetve ennyire közel számít visszafordulásnak. */
const { entered: ENTERED, near: NEAR, away: AWAY } = C.gate;

/** A 4. fejezet helyszíne a történetben: hol jár a játékos, és mit vesz észre (SPEC-4 4., 8.1). */
export class MineStage {
  /** A fák közt haladó fény órája; negatív, amíg nem indult el. */
  private walking = -1;
  private from = 0;
  private side = 1;
  private shut = false;
  /** A kapunál egyszer szól, amíg el nem lép onnan. */
  private atGate = false;
  private room: string | undefined;
  private dark = 0;
  readonly ledger = new LedgerView();
  private readonly spots = new Set<MineSpot>();
  readonly recorder: Recorder;
  readonly pumps: PumpsScene;
  /** Ennyi idő van hátra a leverésből, illetve az emeleti izzó villanásából. */
  private tripped = 0;
  private flashing = 0;
  private yardLit: boolean | undefined;
  /** A kérdés a szalagról: mióta van csend, elhangzott-e már, és melyik válasznál jár. */
  private calm = 0;
  private asked = false;
  private pick: number | undefined;
  private wheel = 0;
  private choices: Choices | undefined;

  constructor(private readonly host: MineHost) {
    const { world, audio, phone } = host;
    this.recorder = new Recorder({ audio, phone, machines: world.mine.machines, send: (e) => host.send(e), talking: () => host.talking(), busy: (on) => host.busy(on), axis: () => host.axis(), line: (l) => host.line(l), skip: () => host.skip() });
    this.pumps = new PumpsScene(world, audio);
  }

  private state(): Story4State | undefined { const s = this.host.story(); return isChapter4(s) ? s : undefined; }
  get active(): boolean { return this.state() !== undefined; }
  /** Könyvet olvas, a magnónál ül vagy válaszol magának: nem járhat. */
  get frozen(): boolean { return this.ledger.isOpen || this.recorder.active || this.pick !== undefined; }
  /** A kiadókönyvben meg kell találni a hamis sort, a térképen a kamrát. */
  get marking(): boolean { const { id } = this.ledger; return (id === 'lampBook' || id === 'mineMap') && !this.state()?.clues.includes(id); }
  /** Melyik gombok élnek, amíg nem járhat. */
  get keyMode(): KeyMode { const s = this.state(); return this.ledger.isOpen ? (this.marking ? 'ledger' : 'reading') : this.recorder.active && s ? this.recorder.keys(s) : 'answer'; }
  /** A magnó hangjai a szalagról szólnak. */
  spoke(text: string, who: string | undefined): boolean {
    if (who !== 'dispatcher' && who !== 'otto' && who !== 'antal') return false;
    this.host.audio.speak(text, SPEAKERS[who satisfies TapeSpeaker]);
    return true;
  }
  /** Az őrkönyv mellé odatehető a fénykép. */
  get compares(): boolean { const s = this.state(); return this.ledger.id === 'guardBook' && s !== undefined && s.clues.includes('photo') && !s.flags['compared']; }
  /** A felvételi folyosón áll, ahol a bányászkép készült. */
  get inCorridor(): boolean { const { x } = this.host.player.position; return this.active && this.room === PLANT_ROOM && x > P.lampRoom && x < P.guard; }

  /** Amit most meg lehet nézni. */
  targets(): ReadonlySet<MineSpot> {
    const { spots } = this, s = this.state();
    spots.clear();
    if (!s || s.beat === 'end') return spots;
    if (!s.clues.includes('keyHook')) spots.add('keyHook');
    const { clues, beat } = s, after = beat === 'pumps' || beat === 'office';
    // A szalag felvétele után a tábla már csak akkor kérdés, amikor a szivattyúk járnak.
    if (this.tripped <= 0 && this.flashing <= 0 && (after || !clues.includes('tape'))) for (const id of SWITCH_IDS) spots.add(`switch:${id}`);
    if (!s.flags['seen.shelf']) spots.add('shelf');
    if (beat === 'dispatch' && !clues.includes('tape')) spots.add('recorder');
    if (after) spots.add('pumps');
    return spots.add('lampBook').add('guardBook').add('board').add('eventLog').add('mineMap');
  }

  use(spot: MineSpot): void {
    const { host, ledger } = this;
    if (spot === 'keyHook') host.send({ type: 'clue:found', id: 'keyHook' });
    else if (spot === 'board') { if (!host.talking()) host.send({ type: 'board:looked' }); }
    else if (spot === 'shelf') { if (!host.talking()) host.send({ type: 'sight', id: 'shelf' }); }
    else if (spot === 'pumps') { if (!host.talking()) host.send({ type: 'pumps:tried' }); }
    else if (spot === 'recorder') { const powered = this.state()?.switches.machines === true; host.send({ type: 'recorder:used' }); if (powered) this.recorder.open(); }
    else if (isSwitch(spot)) this.flip(spot.slice(7) as SwitchId);
    else {
      const known = this.state()?.clues ?? [];
      ledger.open(spot, spot === 'lampBook' && known.includes(spot) ? LAMP_ROWS.findIndex((_, i) => isForged(i)) : spot === 'mineMap' && known.includes(spot) ? CHAMBERS.findIndex(judgeChamber) : undefined);
      host.audio.play('page');
      host.busy(true);
      host.send({ type: 'book:opened', id: spot });
    }
  }
  /** A kar mindig átbillen; ha nem maradhat úgy, egy pillanat múlva minden visszaáll. */
  private flip(id: SwitchId): void {
    const { host } = this, s = this.state();
    if (!s) return;
    if (s.beat === 'pumps' || s.beat === 'office') { if (!host.talking()) host.send({ type: 'switch:turned', id }); return; }
    const { verdict } = turn(s.switches, id), { machines } = host.world.mine, at = { x: M.power.x, y: M.power.y + 0.4, z: M.power.z };
    host.audio.play('fuse_switch', { at });
    if (verdict === 'trip') { this.tripped = M.power.trip; host.audio.play('fuse_trip', { at, delay: 0.12 }); }
    if (verdict === 'window') this.flashing = M.power.bulb.time;
    if (verdict !== 'ok') machines.set({ ...s.switches, [id]: true }, verdict !== 'trip');
    host.send({ type: 'switch:turned', id });
  }

  /** A karok, az udvari lámpa és a diszpécserszoba fényei a kapcsolótábla szerint. */
  private light(s: Story4State, dt: number): void {
    const { host } = this, { machines } = host.world.mine, was = this.tripped > 0 || this.flashing > 0, dead = this.tripped > 0;
    this.tripped = Math.max(0, this.tripped - dt);
    this.flashing = Math.max(0, this.flashing - dt);
    if (!was || (this.tripped === 0 && this.flashing === 0)) {
      machines.set(s.switches);
      if (was) host.audio.play('fuse_switch', { at: { x: M.power.x, y: M.power.y + 0.6, z: M.power.z } });
    }
    const yard = s.switches.yard && !dead;
    if (yard !== this.yardLit) { this.yardLit = yard; host.yardLamp(yard); host.audio.setLoop('mercury_hum', yard ? 1 : 0, 0.2); }
    machines.shine(s.switches.machines && !dead ? this.pumps.dim(s, host.steady()) : 0, this.flashing > 0 ? 1 : 0);
  }

  /** SPEC-4 6.7: a szalag után felteszi magának a kérdést, és válaszolnia kell rá. */
  private wonder(s: Story4State, dt: number, talking: boolean): void {
    if (this.pick !== undefined) return;
    if (s.beat !== 'dispatch' || !s.clues.includes('tape') || theoryOf(s.flags) || this.room !== DISPATCH_ROOM || this.frozen || talking) { this.calm = 0; return; }
    if ((this.calm += dt) < (this.asked ? 0.3 : C.theoryAfter)) return;
    this.calm = 0;
    if (!this.asked) { this.asked = true; this.host.say('theory.ask'); return; }
    this.pick = 0;
    this.host.busy(true);
    this.list();
  }
  private list(): void { (this.choices ??= new Choices()).show(this.pick === undefined ? [] : THEORIES.map((id) => ({ text: TEXTS4[`theory.${id}`]!, fresh: false })), this.pick ?? 0); }
  private answer(code: string): void {
    const number = /^(?:Digit|Numpad)([1-3])$/.exec(code), index = number ? Number(number[1]) - 1 : code === 'KeyE' || code === 'Mouse0' ? this.pick : undefined;
    if (code === 'ArrowDown' || code === 'ArrowUp') this.step(code === 'ArrowDown' ? 1 : -1);
    if (index === undefined) return;
    this.pick = undefined;
    this.list();
    this.host.busy(false);
    this.host.send({ type: 'theory', id: THEORIES[index]! });
  }
  private step(by: number): void { this.pick = (this.pick! + by + THEORIES.length) % THEORIES.length; this.list(); }
  /** Görgő: a válaszok között lép. */
  scroll(delta: number): void {
    if (this.pick === undefined) return;
    this.wheel = Math.sign(delta) === Math.sign(this.wheel) ? this.wheel + delta : delta;
    if (Math.abs(this.wheel) < LOCK.wheelStep) return;
    this.step(Math.sign(this.wheel));
    this.wheel = 0;
  }

  /** Az emeleti ajtó addig nem nyílik, amíg idelent van mit keresni; Dani megmondja, miért. Fentről kifelé mindig nyitható. */
  refuses(door: Door): boolean {
    const { player, talking, send } = this.host, beat = this.state()?.beat;
    // Amíg Gábor odabent van, a konténer ajtaja nem nyílik.
    if (door.id === 'mine-container' && beat !== undefined && BEFORE_PUMPS.includes(beat)) { if (!talking()) send({ type: 'container:tried' }); return true; }
    if (door.id !== seal.id || door.isOpen || beat !== 'lamps' || player.position.z > seal.z) return false;
    if (!talking()) send({ type: 'dispatch:tried' });
    return true;
  }

  press(code: string): void {
    const { ledger, host } = this, s = this.state();
    if (this.pick !== undefined) { this.answer(code); return; }
    if (this.recorder.active) { if (s) this.recorder.press(code, s); return; }
    if (code === 'Tab' || (code === 'KeyE' && !this.marking)) { this.shutLedger(); host.audio.play('page', { volume: 0.5 }); }
    else if (code === 'KeyE' || code === 'Mouse0') {
      const row = ledger.pick();
      if (row === undefined) return;
      if (ledger.id === 'mineMap') {
        const id = CHAMBERS[row]!;
        host.audio.play('pencil');
        host.send({ type: 'chamber:marked', id });
        if (judgeChamber(id)) { ledger.mark(row); host.world.mine.markMap(); }
        ledger.choose(false);
        return;
      }
      host.send({ type: 'row:marked', row });
      if (isForged(row)) ledger.mark(row);
      ledger.choose(false);
    } else if (code === 'KeyF' && this.compares) {
      const photo = host.photoBack();
      if (photo) ledger.lay(photo);
      host.audio.play('page', { volume: 0.4 });
      host.send({ type: 'photo:compared' });
    }
  }
  private shutLedger(): void {
    if (!this.ledger.isOpen) return;
    this.ledger.close();
    this.host.busy(false);
  }

  /** Sötét épületben jár, lekapcsolt telefonnal: a gombja segít. */
  get phoneDue(): boolean { return this.dark > CHAPTER3.darkHint; }

  /** Fejezetkezdéskor és betöltéskor, a `story.start` előtt. */
  begin(story: Story4State): void {
    const { world, phone, player } = this.host;
    world.goToMine(true);
    world.closeGate(this.shut = story.beat !== 'road');
    // Aki már túl van az erdőn, az a fényt is látta.
    this.walking = player.position.x > W.from ? W.time : -1;
    this.atGate = true;
    this.room = undefined;
    this.dark = phone.close = phone.soft = 0;
    phone.on = true;
    if (world.mine.wanderer) world.mine.wanderer.visible = false;
    if (story.clues.includes('mineMap')) world.mine.markMap();
    this.recorder.begin(story);
    this.pumps.begin(story);
    this.tripped = this.flashing = this.calm = 0;
    this.asked = false;
    if (this.pick !== undefined) { this.pick = undefined; this.list(); }
    this.yardLit = undefined;
    this.light(story, 0);
    world.mine.machines.snap();
  }

  leave(): void {
    this.shutLedger();
    this.pumps.leave();
    this.host.yardLamp(true);
    this.host.world.goToMine(false);
    this.host.phone.on = false;
  }

  update(dt: number): void {
    const s = this.state(), { host } = this, { world, player: { position: p }, phone, send } = host;
    if (!s) return;
    world.cellar.setPhone(phone.on);
    if (this.ledger.isOpen) { this.ledger.zoom(host.zooming()); this.ledger.choose(this.marking && !host.talking()); }
    this.wander(dt, p.x);
    this.recorder.update(dt, s);
    this.pumps.update(dt, s);
    this.light(s, dt);
    if (s.beat === 'end') return;
    const room = mineRoom(p.x, p.z, p.y), was = this.room, talking = host.talking();
    this.room = room;
    if (room !== was && (room === COMPRESSOR_ROOM || was === COMPRESSOR_ROOM)) send({ type: 'compressor', inside: room === COMPRESSOR_ROOM });
    if (s.beat === 'road' && p.x > G.x + ENTERED) send({ type: 'yard:entered' });
    if (room === PLANT_ROOM && (s.beat === 'road' || s.beat === 'yard')) send({ type: 'plant:entered' });
    if (room === CONTAINER_ROOM && s.beat === 'pumps' && s.flags['pumps.go']) send({ type: 'office:entered' });
    this.wonder(s, dt, talking);
    this.dark = !phone.on && room !== undefined && room !== CONTAINER_ROOM ? this.dark + dt : 0;

    const shut = s.beat !== 'road';
    if (shut !== this.shut) world.closeGate(this.shut = shut);
    if (p.x > G.x + AWAY) this.atGate = false;
    else if (shut && p.x < G.x + NEAR && !this.atGate && !talking) { this.atGate = true; send({ type: 'gate:tried' }); }

    if (talking) return;
    if (!s.flags['seen.plow'] && p.x > C.plowSeen && s.beat === 'road') send({ type: 'sight', id: 'plow' });
    if (!s.flags['seen.helmets'] && room === PLANT_ROOM && p.x < P.lampRoom && Math.hypot(p.x - P.x0, p.z - S.shelves) < S.helmets) send({ type: 'sight', id: 'helmets' });
    if (!s.flags['seen.seal'] && p.y > P.upper - 0.5 && this.seesSeal(p)) send({ type: 'sight', id: 'seal' });
  }

  /** A tokon lógó pecsét felé néz, közelről. */
  private seesSeal(p: { x: number; z: number }): boolean {
    const x = seal.x - seal.width / 2 - p.x, z = seal.z - p.z, far = Math.hypot(x, z), yaw = this.host.yaw();
    return far < S.seal && (-Math.sin(yaw) * x - Math.cos(yaw) * z) / far > SEAL_COS;
  }

  /** Fehér láng megy a fák közt, az úttal párhuzamosan, aztán eltűnik. Senki nem kommentálja. */
  private wander(dt: number, x: number): void {
    const { wanderer: light } = this.host.world.mine;
    if (!light || this.walking >= W.time) return;
    if (this.walking < 0) {
      if (x < W.from) return;
      this.walking = 0;
      this.from = x + W.ahead;
      this.side = 1;
    }
    this.walking += dt;
    const t = this.walking, at = this.from + (t / W.time) * W.distance;
    light.position.set(at, GROUND.level + W.height + Math.abs(Math.sin(t * W.pace)) * W.bob, mineRoad(at) + this.side * W.aside);
    light.material.opacity = Math.min(1, t / W.fade, Math.max(0, W.time - t) / W.fade);
    light.visible = t < W.time;
  }

  /** Átmeneti vég az M24-ig: elsötétül a kép, jön a cím, aztán a főmenü. */
  get ending(): { dark: number; title: boolean; over: boolean } | undefined {
    const s = this.state(), { fade, title, leave } = C.end;
    return s?.beat === 'end' ? { dark: Math.min(1, s.beatSeconds / fade), title: s.beatSeconds >= title, over: s.beatSeconds >= leave } : undefined;
  }
}

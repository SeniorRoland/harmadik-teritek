import type { Object3D } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER3, CHAPTER4 as C, GROUND, LOCK, MINE as M, SPEAKERS } from '../config';
import type { AnyStory } from '../core/StoryRunner';
import type { MoveInput, PlayerController } from '../player/PlayerController';
import { isForged, LAMP_ROWS } from '../story/chapter4/puzzles/lampBook';
import { ALIVE, SIGNAL_IDS, type SignalId } from '../story/chapter4/puzzles/signals';
import { CHAMBERS, judgeChamber } from '../story/chapter4/puzzles/mineMap';
import { SWITCH_IDS, type SwitchId, turn } from '../story/chapter4/puzzles/power';
import type { TapeSpeaker } from '../story/chapter4/puzzles/tape';
import { THEORIES, theoryOf } from '../story/chapter4/puzzles/theory';
import { officeDone } from '../story/chapter4/clues';
import { listening, pumping } from '../story/chapter4/machine';
import { TEXTS2 } from '../story/chapter2/texts.hu';
import { TEXTS4 } from '../story/chapter4/texts.hu';
import { isChapter4, type Story4Event, type Story4State } from '../story/chapter4/types';
import { type Choice, Choices } from '../ui/Choices';
import type { KeyMode } from '../ui/keyHints';
import { LedgerView } from '../ui/LedgerView';
import type { SpokenLine } from '../ui/Subtitles';
import type { Door } from '../world/Door';
import type { MineSpot } from '../world/mine/pieces';
import { COMPRESSOR_ROOM, CONTAINER_ROOM, DISPATCH_ROOM, mineRoad, mineRoom, onDoorstep, PLANT_ROOM } from '../world/mine/plan';
import type { PhoneLight } from '../world/PhoneLight';
import type { World } from '../world/World';
import { CassetteLock } from './CassetteLock';
import { ChaseScene } from './ChaseScene';
import { MineGabor } from './MineGabor';
import { OfficeScene } from './OfficeScene';
import { PlowDeparture } from './PlowDeparture';
import { PumpsScene } from './PumpsScene';
import { Recorder } from './Recorder';
import { SignalScene, SILENT } from './SignalScene';
import type { SpeechOutput } from './Speech';

export interface MineHost {
  readonly world: World;
  readonly audio: AudioEngine;
  readonly player: PlayerController;
  readonly phone: PhoneLight;
  readonly subtitles: SpeechOutput;
  readonly move: MoveInput;
  /** A kamera helye. */
  readonly eye: { x: number; y: number; z: number };
  /** Dani a megadott helyre kerül, és arra néz. */
  put(at: { x: number; z: number; yawDeg: number }): void;
  story(): AnyStory;
  send(event: Story4Event): void;
  talking(): boolean;
  busy(on: boolean): void;
  /** Merre néz a játékos, radiánban. */
  yaw(): number;
  pitch(): number;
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
const isSignal = (spot: MineSpot): spot is `signal:${SignalId}` => spot.startsWith('signal:');
const container = M.doors.find((d) => d.id === 'mine-container')!, { container: WINDOW, dispatch: UPPER } = M.windows, { window: SEEN } = C.burning, { tower: Z } = C, TOWER_FLASH = Z.at;
const cosOf = (deg: number) => Math.cos((deg * Math.PI) / 180);
const SEAL_COS = Math.cos((S.sealAngleDeg * Math.PI) / 180);
const seal = M.doors.find((d) => d.id === 'mine-dispatch')!;
const shelter = M.doors.find((d) => d.id === 'mine-compressor')!;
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
  /** Dani a kompresszorházban van. */
  private hidden = false;
  private dark = 0;
  readonly ledger = new LedgerView();
  private readonly spots = new Set<MineSpot>();
  readonly recorder: Recorder;
  readonly gabor: MineGabor;
  readonly pumps: PumpsScene;
  readonly office: OfficeScene;
  readonly chase: ChaseScene;
  readonly departure: PlowDeparture;
  readonly signal: SignalScene;
  readonly cassette: CassetteLock;
  /** Hány válasz közül választhat most. */
  options = 0;
  /** Az ablakból látott fény órája; negatív, amíg nem villant fel. */
  private flash = -1;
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
    this.gabor = new MineGabor(world, audio);
    this.pumps = new PumpsScene(world, audio, this.gabor);
    this.cassette = new CassetteLock({ audio, phone, cassette: world.mine.cassette, send: (e) => host.send(e), talking: () => host.talking(), busy: (on) => host.busy(on) });
    this.office = new OfficeScene({ world, audio, subtitles: host.subtitles, state: () => this.state(), send: (e) => host.send(e), busy: (on) => host.busy(on), show: (list, selected) => this.offer(list, selected), }, this.gabor);
    this.chase = new ChaseScene({ world, audio, player: host.player, phone, move: host.move, name: TEXTS2['speaker.gabor']!, send: (e) => host.send(e), talking: () => host.talking(), line: (l) => host.line(l), put: (at) => host.put(at), boards: () => this.departure.start() }, this.gabor);
    this.departure = new PlowDeparture({ world, audio, eye: host.eye, steady: () => host.steady(), listening: () => this.state()?.beat === 'signal' && this.room === COMPRESSOR_ROOM, gone: () => host.send({ type: 'gabor:gone' }) }, this.gabor);
    this.signal = new SignalScene({ world, audio, eye: host.eye, yaw: () => host.yaw(), pitch: () => host.pitch(), send: (e) => host.send(e), waiting: () => !this.departure.active, boards: () => this.departure.start(), way: (from, to) => this.chase.way(from, to), quits: () => this.chase.seeker.state === 'leaving', talking: () => host.talking(), line: (text) => host.line({ who: 'gabor', name: TEXTS2['speaker.gabor']!, text }), think: (text) => host.subtitles.sayText(text, true), interrupt: () => { while (host.subtitles.busy) host.subtitles.skip(); } }, this.gabor);
  }

  private state(): Story4State | undefined { const s = this.host.story(); return isChapter4(s) ? s : undefined; }
  get active(): boolean { return this.state() !== undefined; }
  /** A szereplő modellje, a lámpája, és az udvar útvonalai: a fekete kép alatt készülnek el. */
  async load(): Promise<readonly Object3D[]> {
    const objects = await this.gabor.load(), s = this.state();
    if (s) this.pumps.catchUp();
    this.chase.prepare();
    return objects;
  }
  /** Olvas, a magnónál vagy a kazettánál van, válaszol, vagy Gábor nem engedi el: nem járhat. */
  get frozen(): boolean { return this.ledger.isOpen || this.recorder.active || this.cassette.active || this.pick !== undefined || this.office.active || this.chase.frozen; }
  /** Beszélgetés közben körülnézhet. */
  get looks(): boolean { return this.office.active && !this.ledger.isOpen; }
  /** A kiadókönyvben meg kell találni a hamis sort, a térképen a kamrát. */
  get marking(): boolean { const { id } = this.ledger; return (id === 'lampBook' || id === 'mineMap' || id === 'floodPlan') && !this.state()?.clues.includes(id); }
  /** Melyik gombok élnek, amíg nem járhat. */
  get keyMode(): KeyMode { const s = this.state(); return this.ledger.isOpen ? (this.marking ? 'ledger' : 'reading') : this.recorder.active && s ? this.recorder.keys(s) : this.cassette.active ? (this.cassette.dialing ? 'lock' : 'wait') : this.chase.frozen ? 'wait'
    : this.office.active && !this.office.conversation.choosing ? (this.host.talking() ? 'speech' : 'wait') : 'answer'; }
  /** A magnó hangjai a szalagról szólnak, Gáboré a szájából. */
  spoke(text: string, who: string | undefined): boolean {
    if (!this.active) return false;
    if (who === 'gabor') { this.gabor.say(text); return true; }
    this.gabor.hush();
    if (SILENT.has(text)) return true;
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
    const { clues, beat } = s, after = pumping(beat);
    // A szalag felvétele után a tábla már csak akkor kérdés, amikor a szivattyúk járnak.
    if (this.tripped <= 0 && this.flashing <= 0 && (after || !clues.includes('tape'))) for (const id of SWITCH_IDS) spots.add(`switch:${id}`);
    if (!s.flags['seen.shelf']) spots.add('shelf');
    if (beat === 'dispatch' && !clues.includes('tape')) spots.add('recorder');
    if (after) spots.add('pumps');
    if (this.room === CONTAINER_ROOM) {
      if (!clues.includes('gateKey')) spots.add('gateKey');
      spots.add('floodPlan').add('defector').add(s.flags['cassette'] ? 'ottoNote' : 'cassette');
    }
    if (listening(s) && this.room === COMPRESSOR_ROOM) for (const id of SIGNAL_IDS) spots.add(`signal:${id}`);
    return spots.add('lampBook').add('guardBook').add('board').add('eventLog').add('mineMap');
  }

  use(spot: MineSpot): void {
    const { host, ledger } = this;
    if (spot === 'keyHook') host.send({ type: 'clue:found', id: 'keyHook' });
    else if (spot === 'board') { if (!host.talking()) host.send({ type: 'board:looked' }); }
    else if (spot === 'shelf') { if (!host.talking()) host.send({ type: 'sight', id: 'shelf' }); }
    else if (spot === 'pumps') { if (!host.talking()) host.send({ type: 'pumps:tried' }); }
    else if (spot === 'recorder') { const powered = this.state()?.switches.machines === true; host.send({ type: 'recorder:used' }); if (powered) this.recorder.open(); }
    else if (spot === 'gateKey') { host.audio.play('dial_click', { at: M.office.gateKey }); host.send({ type: 'clue:found', id: 'gateKey' }); }
    else if (spot === 'cassette') this.cassette.open();
    // A jó jelet beszéd közben is elfogadja; a rosszról egyszerre csak egyszer szól.
    else if (isSignal(spot)) { const id = spot.slice(7) as SignalId; if (id === ALIVE && host.subtitles.busy) host.subtitles.skip(); if (id === ALIVE || !host.talking()) host.send({ type: 'signal:picked', id }); }
    else if (isSwitch(spot)) this.flip(spot.slice(7) as SwitchId);
    else {
      const known = this.state()?.clues ?? [];
      ledger.open(spot, spot === 'lampBook' && known.includes(spot) ? LAMP_ROWS.findIndex((_, i) => isForged(i)) : spot === 'mineMap' && known.includes('mineMap') || spot === 'floodPlan' && known.includes(spot) ? CHAMBERS.findIndex(judgeChamber) : undefined);
      host.audio.play('page');
      host.busy(true);
      if (spot === 'defector' || spot === 'ottoNote') host.send({ type: 'clue:found', id: spot });
      else if (spot !== 'floodPlan') host.send({ type: 'book:opened', id: spot });
    }
  }
  /** A kar mindig átbillen; ha nem maradhat úgy, egy pillanat múlva minden visszaáll. */
  private flip(id: SwitchId): void {
    const { host } = this, s = this.state();
    if (!s) return;
    if (pumping(s.beat)) { if (!host.talking()) host.send({ type: 'switch:turned', id }); return; }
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
  /** A választható mondatok; az első alkalommal készül el a listájuk. */
  private offer(list: readonly Choice[], selected: number): void {
    this.options = list.length;
    if (list.length || this.choices) (this.choices ??= new Choices()).show(list, selected);
  }
  private list(): void { this.offer(this.pick === undefined ? [] : THEORIES.map((id) => ({ text: TEXTS4[`theory.${id}`]!, fresh: false })), this.pick ?? 0); }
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
    if (this.cassette.active) { this.cassette.scroll(delta); return; }
    if (this.office.active) { this.office.conversation.wheel(delta); return; }
    if (this.pick === undefined) return;
    this.wheel = Math.sign(delta) === Math.sign(this.wheel) ? this.wheel + delta : delta;
    if (Math.abs(this.wheel) < LOCK.wheelStep) return;
    this.step(Math.sign(this.wheel));
    this.wheel = 0;
  }

  /** Gábor elől Dani belülről elreteszeli az ajtót; utána, amíg kint áll, nincs vele dolga. */
  bolts(door: Door): 'free' | 'due' | 'done' { return door.id !== shelter.id || !this.signal.holds ? 'free' : this.signal.bolted ? 'done' : 'due'; }
  /** Az emeleti ajtó addig nem nyílik, amíg idelent van mit keresni; Dani megmondja, miért. Fentről kifelé mindig nyitható. */
  refuses(door: Door): boolean {
    const { player, talking, send } = this.host, s = this.state(), beat = s?.beat;
    // Amíg Gábor odabent van, a konténer ajtaja nem nyílik.
    if (door.id === container.id && s && !pumping(s.beat)) { if (!talking()) send({ type: 'container:tried' }); return true; }
    if (door.id === container.id && beat === 'gabor' && !s?.flags['free']) return true;
    // Mindennel a kezében már nem jut ki: Gábor ott áll az ajtóban.
    if (door.id === container.id && s?.beat === 'office' && officeDone(s) && this.room === CONTAINER_ROOM) { send({ type: 'gabor:met' }); return true; }
    if (door.id === shelter.id && this.signal.bolted) this.signal.bolt(false);
    if (door.id !== seal.id || door.isOpen || beat !== 'lamps' || player.position.z > seal.z) return false;
    if (!talking()) send({ type: 'dispatch:tried' });
    return true;
  }

  press(code: string): void {
    const { ledger, host } = this, s = this.state();
    if (this.pick !== undefined) { this.answer(code); return; }
    if (this.cassette.active) { this.cassette.press(code); return; }
    if (this.office.active && !ledger.isOpen) { this.office.press(code); return; }
    if (this.chase.frozen) return;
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
      if (ledger.id === 'floodPlan') {
        host.audio.play('pencil');
        host.send({ type: 'plan:read', id: CHAMBERS[row]! });
        if (judgeChamber(CHAMBERS[row]!)) ledger.mark(row);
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
    this.hidden = false;
    this.dark = phone.close = phone.soft = 0;
    phone.on = true;
    if (world.mine.wanderer) world.mine.wanderer.visible = false;
    if (story.clues.includes('mineMap')) world.mine.markMap();
    this.recorder.begin(story);
    world.mine.flare = 1;
    world.mine.gateKey.visible = !story.clues.includes('gateKey');
    this.flash = -1;
    this.cassette.begin(story);
    this.pumps.begin(story);
    this.office.begin(story);
    this.chase.begin(story);
    this.departure.begin(!story.flags['plowGone']);
    this.signal.begin(story);
    if (pumping(story.beat) && story.beat !== 'pumps' && story.beat !== 'office') { world.mine.moveCart(story.beat === 'gabor' ? M.rails.carts[0][0] : M.rails.bumper + C.crashed); world.mine.doors.find((d) => d.id === container.id)!.setOpen(); }
    // Gábor nyitja ki, amikor odaér.
    if (story.beat === 'gabor') world.mine.doors.find((d) => d.id === container.id)!.shut();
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
    this.departure.leave();
    this.host.yardLamp(true);
    this.host.world.goToMine(false);
    this.host.phone.on = false;
  }

  update(dt: number): void {
    const s = this.state(), { host } = this, { world, player: { position: p }, phone, send } = host;
    if (!s) return;
    world.cellar.setPhone(phone.on);
    if (this.ledger.isOpen) this.ledger.choose(this.marking && !host.talking());
    this.wander(dt, p.x);
    this.recorder.update(dt, s);
    const before = this.room;
    world.mineView = before === PLANT_ROOM || before === COMPRESSOR_ROOM ? undefined : p;
    world.mine.gateKey.visible = !s.clues.includes('gateKey');
    this.cassette.update(dt);
    this.pumps.update(dt, s);
    this.office.update(dt, s, p, host.eye);
    this.chase.update(dt, s);
    this.departure.update(dt);
    // Amikor Dani beér, Gábor feladja: innentől a jelenet mozgatja, amíg be nem ül.
    if (!this.departure.active && (s.beat === 'office' || s.beat === 'end' || (s.beat === 'signal' && s.flags['plowGone']))) this.gabor.show(false);
    this.signal.update(dt, s);
    this.light(s, dt);
    if (s.beat === 'end') return;
    const room = mineRoom(p.x, p.z, p.y), was = this.room, talking = host.talking();
    this.room = room;
    // Menekülés közben a küszöb még nem búvóhely.
    const hidden = room === COMPRESSOR_ROOM && (s.beat !== 'chase' || !onDoorstep(p));
    if (hidden !== this.hidden) send({ type: 'compressor', inside: this.hidden = hidden });
    if (s.beat === 'road' && p.x > G.x + ENTERED) send({ type: 'yard:entered' });
    if (room === PLANT_ROOM && (s.beat === 'road' || s.beat === 'yard')) send({ type: 'plant:entered' });
    if (room === CONTAINER_ROOM && s.beat === 'pumps' && s.flags['pumps.go']) send({ type: 'office:entered' });
    if (room !== CONTAINER_ROOM && was === CONTAINER_ROOM && s.beat === 'gabor') send({ type: 'office:left' });
    this.guard(s, p);
    this.lookOut(dt, s, p, talking);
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

  /** A konténer ajtaja becsukódik Dani mögött; aki mindennel a kezében a nyitott ajtón menne ki, Gáborral találja szembe magát. */
  private guard(s: Story4State, p: { x: number; z: number }): void {
    if (s.beat !== 'office' || this.room !== CONTAINER_ROOM) return;
    const door = this.host.world.mine.doors.find((d) => d.id === container.id)!, deep = p.z - container.z;
    if (deep > C.shutBehind && door.isOpen) door.close();
    if (officeDone(s) && door.isOpen && Math.hypot(p.x - container.x, deep) < C.gabor.room) this.host.send({ type: 'gabor:met' });
  }

  /** Az ablakokból: Gábor a kályhánál, és egyszer, a rejtvények közben a fehér fény az aknatoronynál. */
  private lookOut(dt: number, s: Story4State, p: { x: number; y: number; z: number }, talking: boolean): void {
    const light = this.host.world.mine.towerLight, yaw = this.host.yaw(), facing = (x: number, z: number) => (-Math.sin(yaw) * (x - p.x) - Math.cos(yaw) * (z - p.z)) / (Math.hypot(x - p.x, z - p.z) || 1);
    if (!pumping(s.beat) && !s.clues.includes('burning') && !talking && this.room === undefined && p.z < M.container.z0) {
      // Az ablakon át látnia kell: szemből csak a polcok látszanak, oldalról a kályha is.
      const { at } = C.burning, x = p.x + (at.x - p.x) * ((M.container.z0 - p.z) / (at.z - p.z));
      if (Math.hypot(x - p.x, M.container.z0 - p.z) < SEEN.near && x > WINDOW.x0 + SEEN.edge && x < WINDOW.x1 - SEEN.edge && facing(at.x, at.z) > cosOf(SEEN.angleDeg)) this.host.send({ type: 'clue:found', id: 'burning' });
    }
    if (!light || s.beat !== 'dispatch') return;
    if (this.flash >= 0) {
      this.flash += dt;
      light.material.opacity = Math.max(0, Math.sin(Math.min(1, this.flash / Z.time) * Math.PI)) ** 0.4;
      light.visible = this.flash < Z.time;
      if (!light.visible) this.flash = -1;
      if (this.flash > 1 && !talking) this.host.send({ type: 'sight', id: 'tower' });
      return;
    }
    if (s.flags['seen.tower'] || s.beatSeconds < Z.after || this.room !== DISPATCH_ROOM || talking || this.frozen) return;
    // Az üvegen át látszania kell, különben hiába villanna.
    const { eye } = this.host, high = GROUND.level + TOWER_FLASH.y, t = (M.plant.z1 - p.z) / (TOWER_FLASH.z - p.z), x = p.x + (TOWER_FLASH.x - p.x) * t, y = eye.y + (high - eye.y) * t;
    if (x < UPPER.x0 + 0.1 || x > UPPER.x1 - 0.2 || y < UPPER.y0 + 0.08 || Math.abs(this.host.pitch() + 0.25) > Z.pitch || facing(TOWER_FLASH.x, TOWER_FLASH.z) < cosOf(Z.angleDeg)) return;
    this.flash = 0;
    light.position.set(TOWER_FLASH.x, GROUND.level + TOWER_FLASH.y, TOWER_FLASH.z);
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

  /** Vágás feketére; a sötétben még három koppanás, aztán a cím és a főmenü. */
  get ending(): { dark: number; title: boolean; over: boolean } | undefined {
    const s = this.state(), { title, leave } = C.end;
    return s?.beat === 'end' ? { dark: 1, title: s.beatSeconds >= title, over: s.beatSeconds >= leave } : undefined;
  }
}

import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER3, CHAPTER4 as C, GROUND, MINE as M } from '../config';
import type { AnyStory } from '../core/StoryRunner';
import type { PlayerController } from '../player/PlayerController';
import { isForged, LAMP_ROWS } from '../story/chapter4/puzzles/lampBook';
import { isChapter4, type Story4Event, type Story4State } from '../story/chapter4/types';
import { LedgerView } from '../ui/LedgerView';
import type { Door } from '../world/Door';
import type { MineSpot } from '../world/mine/pieces';
import { COMPRESSOR_ROOM, CONTAINER_ROOM, mineRoad, mineRoom, PLANT_ROOM } from '../world/mine/plan';
import type { PhoneLight } from '../world/PhoneLight';
import type { World } from '../world/World';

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
}

const { wanderer: W, sights: S } = C, { gate: G, plant: P } = M;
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

  constructor(private readonly host: MineHost) {}

  private state(): Story4State | undefined { const s = this.host.story(); return isChapter4(s) ? s : undefined; }
  get active(): boolean { return this.state() !== undefined; }
  /** Könyvet olvas: nem járhat. */
  get frozen(): boolean { return this.ledger.isOpen; }
  /** A kiadókönyvben még meg kell találni a hamis sort. */
  get marking(): boolean { return this.ledger.id === 'lampBook' && !this.state()?.clues.includes('lampBook'); }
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
    return spots.add('lampBook').add('guardBook').add('board');
  }

  use(spot: MineSpot): void {
    const { host, ledger } = this;
    if (spot === 'keyHook') host.send({ type: 'clue:found', id: 'keyHook' });
    else if (spot === 'board') { if (!host.talking()) host.send({ type: 'board:looked' }); }
    else {
      ledger.open(spot, spot === 'lampBook' && !this.unsolved ? LAMP_ROWS.findIndex((_, i) => isForged(i)) : undefined);
      host.audio.play('page');
      host.busy(true);
      host.send({ type: 'book:opened', id: spot });
    }
  }
  private get unsolved(): boolean { return !this.state()?.clues.includes('lampBook'); }

  /** Az emeleti ajtó addig nem nyílik, amíg idelent van mit keresni; Dani megmondja, miért. Fentről kifelé mindig nyitható. */
  refuses(door: Door): boolean {
    const { player, talking, send } = this.host;
    if (door.id !== seal.id || door.isOpen || this.state()?.beat !== 'lamps' || player.position.z > seal.z) return false;
    if (!talking()) send({ type: 'dispatch:tried' });
    return true;
  }

  press(code: string): void {
    const { ledger, host } = this;
    if (code === 'Tab' || (code === 'KeyE' && !this.marking)) { this.shutLedger(); host.audio.play('page', { volume: 0.5 }); }
    else if (code === 'KeyE' || code === 'Mouse0') {
      const row = ledger.pick();
      if (row === undefined) return;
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
  }

  leave(): void {
    this.shutLedger();
    this.host.world.goToMine(false);
    this.host.phone.on = false;
  }

  update(dt: number): void {
    const s = this.state(), { host } = this, { world, player: { position: p }, phone, send } = host;
    if (!s) return;
    world.cellar.setPhone(phone.on);
    if (this.ledger.isOpen) { this.ledger.zoom(host.zooming()); this.ledger.choose(this.marking && !host.talking()); }
    this.wander(dt, p.x);
    if (s.beat === 'end') return;
    const room = mineRoom(p.x, p.z, p.y), was = this.room, talking = host.talking();
    this.room = room;
    if (room !== was && (room === COMPRESSOR_ROOM || was === COMPRESSOR_ROOM)) send({ type: 'compressor', inside: room === COMPRESSOR_ROOM });
    if (s.beat === 'road' && p.x > G.x + ENTERED) send({ type: 'yard:entered' });
    if (room === PLANT_ROOM && (s.beat === 'road' || s.beat === 'yard')) send({ type: 'plant:entered' });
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

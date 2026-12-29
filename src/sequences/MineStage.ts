import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER3, CHAPTER4 as C, GROUND, MINE as M } from '../config';
import type { AnyStory } from '../core/StoryRunner';
import type { PlayerController } from '../player/PlayerController';
import { isChapter4, type Story4Event, type Story4State } from '../story/chapter4/types';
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
}

const { wanderer: W, sights: S } = C, { gate: G, plant: P } = M;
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

  constructor(private readonly host: MineHost) {}

  private state(): Story4State | undefined { const s = this.host.story(); return isChapter4(s) ? s : undefined; }
  get active(): boolean { return this.state() !== undefined; }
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
    this.host.world.goToMine(false);
    this.host.phone.on = false;
  }

  update(dt: number): void {
    const s = this.state(), { host } = this, { world, player: { position: p }, phone, send } = host;
    if (!s) return;
    world.cellar.setPhone(phone.on);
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
    if (!s.flags['seen.seal'] && p.y > P.upper - 0.5 && Math.hypot(p.x - seal.x, p.z - seal.z) < S.seal) send({ type: 'sight', id: 'seal' });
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

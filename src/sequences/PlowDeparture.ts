import { MathUtils, Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER4 as C, GABOR as G, GROUND, MINE as M, PLOW } from '../config';
import type { Point } from '../world/characters/walk';
import { turnBetween } from '../world/characters/walk';
import { departure } from '../world/mine/departure';
import type { World } from '../world/World';
import { type MineGabor, NOBODY } from './MineGabor';

export interface DepartureHost {
  readonly world: World;
  readonly audio: AudioEngine;
  readonly eye: { x: number; y: number; z: number };
  steady(): boolean;
  /** Dani a kompresszorházból hallgatja: neki az is elég, ha már nem hallja a motort. */
  listening(): boolean;
  /** Kihajtott, és már nem látszik. */
  gone(): void;
}

type Phase = 'none' | 'walk' | 'board' | 'drive';

/** SPEC-4 8.6: Gábor feladja, beül a hókotróba, kitolat, és a kapun át elhajt. */
export class PlowDeparture {
  private phase: Phase = 'none';
  private time = 0;
  private askew = 0;
  private hum = -1;
  private told = false;
  private readonly ride = { x: 0, y: GROUND.level, z: 0, yaw: 0, time: 0 };
  private readonly out = new Vector3();
  private readonly motor = new Vector3();

  constructor(private readonly host: DepartureHost, private readonly gabor: MineGabor) {}

  get active(): boolean { return this.phase !== 'none'; }

  /** `here`: az autó még az udvaron áll. */
  begin(here: boolean): void {
    this.phase = 'none';
    this.silence();
    this.host.world.mine.setPlow(here);
  }
  /** Már az autó mellett áll. */
  start(): void {
    const { host: { world: { mine: { plow } } }, gabor: { who } } = this;
    if (!plow || !who) { this.phase = 'none'; this.host.world.mine.setPlow(false); this.host.gone(); return; }
    const away = plow.place({ x: PLOW.stand.x + 20, z: PLOW.stand.z });
    this.out.set(away.x, GROUND.level + 1.7, away.z);
    this.gabor.swing = 0;
    who.go(plow.place(PLOW.stand));
    plow.door = 1;
    this.told = false;
    this.next('walk');
  }
  leave(): void { this.phase = 'none'; this.silence(); }

  update(dt: number): void {
    const { host, gabor } = this, { world } = host, { plow } = world.mine, { who } = gabor;
    if (this.phase === 'none' || !plow || !who) return;
    this.time += dt;
    plow.update(dt, host.eye, host.steady());
    this.motor.set(plow.x, GROUND.level + 1, plow.z);
    if (this.phase === 'walk') {
      gabor.show(true);
      // Háttal az ülésnek fordul, onnan ül be.
      who.lookAt = who.walk.path.length ? undefined : this.out;
      gabor.update(dt, NOBODY);
      gabor.shine(BEAM);
      this.askew = turnBetween(plow.yaw + Math.PI / 2, who.walk.yaw);
      if (who.walk.path.length || who.walk.speed > 0 || Math.abs(this.askew) > G.exit.aligned) return;
      this.next('board');
    }
    gabor.show(true, false);
    this.sit(dt);
    if (this.phase === 'drive') this.roar();
    if (this.phase !== 'drive') return;
    if (!this.told && (plow.gone || (host.listening() && plow.x < C.depart.heard && plow.speed > PLOW.backSpeed))) { this.told = true; host.gone(); }
    if (!plow.gone) return;
    this.leave();
    gabor.show(false);
  }

  private sit(dt: number): void {
    const { ride, host: { world } } = this, who = this.gabor.who!, plow = world.mine.plow!, { time, shut } = G.exit, d = PLOW.dash;
    if (this.phase === 'board' && this.time > time && plow.door > 0) { plow.door = 0; this.host.audio.play('car_door', { at: this.motor, volume: G.doorVolume }); }
    if (this.phase === 'board' && this.time > time + shut) { this.next('drive'); world.mine.freePlow(); plow.depart(ROUTE ??= departure()); }
    ride.x = plow.x; ride.z = plow.z;
    ride.yaw = plow.yaw + (this.phase === 'board' ? this.askew * Math.max(0, 1 - this.time) : 0);
    ride.time = this.phase === 'board' ? Math.max(0, time - this.time) : 0;
    const face = plow.place(d);
    who.glow.at.set(face.x, GROUND.level + d.y, face.z);
    who.glow.color.set(d.color);
    who.glow.level = MathUtils.lerp(d.driving, d.open, plow.opened);
    who.dim = G.cabin;
    who.lookAt = undefined;
    who.sit(ride);
    who.update(dt, NOBODY, world.probes, world.shownLamps());
  }

  /** A motor hangja: menet közben magasabb. */
  private roar(): void {
    const plow = this.host.world.mine.plow!, { audio } = this.host, level = plow.gone ? 0 : 1 + plow.speed, { idle, drive } = PLOW.engine;
    if (level > 0) audio.moveLoop('plow_loop', this.motor);
    if (Math.abs(level - this.hum) < 0.1 && this.hum >= 0) return;
    this.hum = level;
    audio.setLoop('plow_loop', level > 0 ? 1 : 0, 0.6, idle + ((drive - idle) * plow.speed) / PLOW.cruise);
  }
  private silence(): void {
    if (this.hum < 0) return;
    this.hum = -1;
    this.host.audio.setLoop('plow_loop', 0, 0.6);
  }
  private next(phase: Phase): void { this.phase = phase; this.time = 0; }
}
/** Egyszer készül el. */
let ROUTE: { back: Point[]; on: Point[] } | undefined;
const BEAM = { from: M.plow.torch.from, to: M.plow.torch.to, halfAngle: M.plow.torch.halfAngle, level: M.plow.torch.level };

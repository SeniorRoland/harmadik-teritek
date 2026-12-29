import { AdditiveBlending, CanvasTexture, Group, Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry, Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER4 as C, GROUND, MINE as M } from '../config';
import type { Story4State } from '../story/chapter4/types';
import { createHalo } from '../world/characters/CarbideLamp';
import { type Figure, loadFigure } from '../world/characters/loadFigure';
import type { Door } from '../world/Door';
import { mineSnow } from '../world/mine/plan';
import type { World } from '../world/World';

const { pumps: P } = C, { gabor: G } = P, ENGINE = { x: M.pumps.x0, y: 1.2, z: M.pumps.door };
/** Gábor senkire nem vár az udvaron. */
const NOBODY = { x: 0, z: 0 };

/** SPEC-4 8.4: Gábor átmegy a gépházba, elindulnak a szivattyúk, és Papa kopog. A történet órájáról játszik, így a felirattal együtt halad. */
export class PumpsScene {
  who: Figure | undefined;
  /** A zseblámpa: fénye a kezében és a folt előtte a havon. */
  private readonly torch = new Group();
  private readonly pool: Mesh;
  private readonly halo = createHalo(G.torch.color, G.torch.halo);
  private readonly door: Door;
  private last = 0;
  private running = false;
  private readonly hand = new Vector3();

  constructor(private readonly world: World, private readonly audio: AudioEngine) {
    this.door = world.mine.doors.find((d) => d.id === 'mine-container')!;
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!, fade = (canvas.width = canvas.height = 128, g.createRadialGradient(64, 64, 0, 64, 64, 64));
    for (const [stop, level] of [[0, 1], [0.35, 0.62], [0.7, 0.16], [1, 0]] as const) fade.addColorStop(stop, `rgba(255,255,255,${level})`);
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
    this.pool = new Mesh(new PlaneGeometry(...G.torch.pool).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: new CanvasTexture(canvas), color: G.torch.color, transparent: true, opacity: G.torch.level, blending: AdditiveBlending, depthWrite: false }));
    this.torch.name = 'gaborTorch';
    this.torch.add(this.pool, this.halo);
  }

  async load(): Promise<readonly Object3D[]> {
    if (!this.who) {
      const { world } = this, who = this.who = await loadFigure('gabor');
      who.dim = G.dim;
      who.place(G.path[0]!.x, G.path[0]!.z, Math.PI);
      who.update(0, NOBODY, world.probes, world.shownLamps());
      this.catchUp();
    }
    return [this.who.object, this.torch];
  }

  /** Csak az jelenik meg, ami az adott pillanatban már megtörtént. */
  begin(s: Story4State): void {
    this.last = s.beat === 'pumps' ? s.beatSeconds : 0;
    this.show(false);
    this.world.mine.machines.pumpsOpen = 0;
    if ((this.after(s) || this.last > 0) && !this.door.isOpen) this.door.setOpen();
    this.catchUp();
    this.hum(this.after(s));
  }
  /** Útközben mentett állás: ott folytatja, ahol tartott. Betöltéskor a modell a jelenet után is elkészülhet. */
  private catchUp(): void {
    const { who, last, world } = this;
    if (!who || last < P.cross || last >= P.slam) return;
    this.set(who);
    for (let t = P.cross; t < last; t += G.step) who.update(G.step, NOBODY, world.probes, world.shownLamps());
  }
  private set(who: Figure): void { who.place(G.path[0]!.x, G.path[0]!.z, Math.PI); who.walk.pace = G.pace; who.go(...G.path.slice(1)); }
  private after(s: Story4State): boolean { return s.beat === 'office' || (s.beat === 'pumps' && s.beatSeconds >= P.go); }

  leave(): void { this.show(false); this.hum(false); }
  private show(on: boolean): void { if (this.who) this.who.object.visible = on; this.torch.visible = on; }
  private hum(on: boolean): void {
    if (on === this.running) return;
    this.running = on;
    for (const id of ['pumps_near', 'pumps_far'] as const) this.audio.setLoop(id, on ? 1 : 0, on ? P.swell : 0);
  }

  /** Mennyire ég közben az emeleti lámpa, 0..1. `steady`: villódzás nélkül. */
  dim(s: Story4State, steady: boolean): number {
    const t = s.beatSeconds - P.rumble;
    return steady || s.beat !== 'pumps' || t < 0 || t > P.dim ? 1 : 1 - 0.75 * Math.sin((t / P.dim) * Math.PI) * (0.7 + 0.3 * Math.sin(t * 31));
  }

  update(dt: number, s: Story4State): void {
    if (s.beat !== 'pumps') { this.show(false); return; }
    const { world, audio, who, door, last } = this, now = this.last = s.beatSeconds, reached = (at: number) => last < at && now >= at, { machines } = world.mine;
    if (last === 0 && now > 0 && !door.isOpen) door.toggle();
    if (reached(P.cross) && who) this.set(who);
    const out = now >= P.cross && now < P.slam;
    this.show(out);
    if (out && who) {
      who.update(dt, NOBODY, world.probes, world.shownLamps());
      const { x, z, yaw } = who.walk, sin = Math.sin(yaw), cos = Math.cos(yaw), { ahead, height, aside, reach } = G.torch, y = who.object.position.y;
      this.halo.position.copy(this.hand.set(x + sin * ahead - cos * aside, y + height, z + cos * ahead + sin * aside));
      const px = x + sin * reach, pz = z + cos * reach;
      this.pool.position.set(px, GROUND.level + mineSnow(px, pz) + 0.05, pz);
      this.pool.rotation.y = yaw;
      // Odabent a gépház falába veszne a folt.
      this.pool.visible = px < M.pumps.x0 - 0.4;
      this.halo.visible = x < M.pumps.x0;
      machines.pumpsOpen = Math.max(machines.pumpsOpen, x > M.pumps.x0 - G.opens ? Math.min(G.doorDeg, machines.pumpsOpen + (G.doorDeg / G.doorTime) * dt) : 0);
    }
    if (reached(P.slam)) { machines.pumpsOpen = 0; audio.play('iron_door', { at: ENGINE }); }
    if (now >= P.rumble && !this.running) { this.hum(true); audio.play('glass_rattle', { at: P.panes, volume: 0.8 }); }
    const shake = now - P.rumble;
    if (shake >= 0 && last - P.rumble <= P.shake.time) world.mine.rattle(shake < P.shake.time ? P.shake.by * (1 - shake / P.shake.time) * Math.sin(shake * 90) : 0);
    if (reached(P.knock)) for (let i = 0; i < 6; i++) audio.play('knock_pipe', { at: P.pipe, volume: P.knocks.volume, delay: i * P.knocks.every + (i > 2 ? P.knocks.pause : 0) });
  }
}

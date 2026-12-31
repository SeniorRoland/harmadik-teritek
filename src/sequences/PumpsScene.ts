import { MathUtils } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER4 as C, MINE as M } from '../config';
import { pumping } from '../story/chapter4/machine';
import type { Story4State } from '../story/chapter4/types';
import type { Figure } from '../world/characters/loadFigure';
import type { Door } from '../world/Door';
import type { World } from '../world/World';
import { type Beam, type MineGabor, NOBODY } from './MineGabor';

const { pumps: P } = C, { gabor: G } = P, ENGINE = { x: M.pumps.x0, y: 1.2, z: M.pumps.door };
const { torch: T } = G, BEAM: Beam = { from: T.reach - T.pool[1] / 2, to: T.reach + T.pool[1] / 2, halfAngle: Math.atan(T.pool[0] / 2 / T.reach), level: T.level }, OFF: Beam = { ...BEAM, level: 0 };
/** A kályhánál: egy papír ideje. */
const { burning: B } = C;

const toneOf = (beat: Story4State['beat']): number => (beat in P.sink ? P.sink[beat as keyof typeof P.sink] : 1);

/** SPEC-4 8.4: Gábor átmegy a gépházba, elindulnak a szivattyúk, és Papa kopog. A történet órájáról játszik, így a felirattal együtt halad. */
export class PumpsScene {
  private readonly door: Door;
  private last = 0;
  private running = false;
  /** A távoli morajlás hangmagassága: hol tart, és mit állított be utoljára. */
  private tone = 1;
  private heard = 1;
  /** A kályhánál: hol tart a mostani papírral, másodperc. */
  private paper = 0;

  constructor(private readonly world: World, private readonly audio: AudioEngine, private readonly gabor: MineGabor) { this.door = world.mine.doors.find((d) => d.id === 'mine-container')!; }

  /** Csak az jelenik meg, ami az adott pillanatban már megtörtént. */
  begin(s: Story4State): void {
    this.last = s.beat === 'pumps' ? s.beatSeconds : 0;
    this.paper = 0;
    this.gabor.show(false);
    this.world.mine.machines.pumpsOpen = 0;
    if ((this.after(s) || this.last > 0) && !this.door.isOpen) this.door.setOpen();
    this.catchUp();
    this.tone = toneOf(s.beat);
    this.heard = 1;
    this.hum(this.after(s));
  }
  /** Útközben mentett állás: ott folytatja, ahol tartott. Betöltéskor a modell a jelenet után is elkészülhet. */
  catchUp(): void {
    const { last, world, gabor: { who } } = this;
    if (!who || last < P.cross || last >= P.slam) return;
    this.set(who);
    for (let t = P.cross; t < last; t += G.step) who.update(G.step, NOBODY, world.probes, world.shownLamps());
  }
  private set(who: Figure): void { who.place(G.path[0]!.x, G.path[0]!.z, Math.PI); who.walk.pace = G.pace; who.go(...G.path.slice(1)); }
  private after(s: Story4State): boolean { return s.beat === 'pumps' ? s.beatSeconds >= P.go : pumping(s.beat); }

  leave(): void { this.gabor.show(false); this.hum(false); }
  /** A távoli morajlás a fejezet végéig lassan mélyül. */
  private sink(dt: number, beat: Story4State['beat']): void {
    if (!this.running) return;
    this.tone = MathUtils.damp(this.tone, toneOf(beat), P.sinking, dt);
    if (Math.abs(this.tone - this.heard) < 0.004) return;
    this.audio.setLoop('pumps_far', 1, 0, this.heard = this.tone);
  }
  private hum(on: boolean): void {
    if (on === this.running) return;
    this.running = on;
    for (const id of ['pumps_near', 'pumps_far'] as const) this.audio.setLoop(id, on ? 1 : 0, on ? P.swell : 0);
  }

  /** SPEC-4 4.: egyenként rakja a tűzre a papírokat, és mindegyiket elolvassa. Csak akkor mozog, ha Dani az udvaron van. */
  private burn(dt: number, s: Story4State): void {
    const { gabor, world } = this, { who } = gabor, near = s.beat !== 'road' && world.mineView !== undefined && Math.hypot(world.mineView.x - B.at.x, world.mineView.z - B.at.z) < B.seen;
    if (who && near && !who.object.visible) gabor.place(B.at.x, B.at.z, MathUtils.degToRad(B.yawDeg));
    gabor.show(near, false);
    if (!who || !near) return;
    this.paper = (this.paper + dt) % B.every;
    const [from, to] = B.bend, down = this.paper > from && this.paper < to;
    who.lookAt = B.look;
    who.bow = down ? B.bow : B.read;
    // Fellobban, amikor a papír a tűzbe kerül.
    world.mine.flare = down ? 1 + (B.flare - 1) * Math.sin(((this.paper - from) / (to - from)) * Math.PI) : 1;
    gabor.update(dt, NOBODY, false);
  }

  /** Mennyire ég közben az emeleti lámpa, 0..1. `steady`: villódzás nélkül. */
  dim(s: Story4State, steady: boolean): number {
    const t = s.beatSeconds - P.rumble;
    return steady || s.beat !== 'pumps' || t < 0 || t > P.dim ? 1 : 1 - 0.75 * Math.sin((t / P.dim) * Math.PI) * (0.7 + 0.3 * Math.sin(t * 31));
  }

  update(dt: number, s: Story4State): void {
    this.sink(dt, s.beat);
    if (!pumping(s.beat)) { this.burn(dt, s); return; }
    if (s.beat !== 'pumps') return;
    const { world, gabor, door, last } = this, { who } = gabor, now = this.last = s.beatSeconds, reached = (at: number) => last < at && now >= at, { machines } = world.mine;
    if (last === 0 && now > 0 && !door.isOpen) door.toggle();
    if (reached(P.cross) && who) this.set(who);
    const out = now >= P.cross && now < P.slam;
    if (now < P.cross) { this.burn(dt, s); return this.sound(reached, now, last); }
    gabor.show(out);
    if (out && who) {
      gabor.update(dt);
      const { x, yaw } = who.walk;
      // Odabent a gépház falába veszne a folt.
      gabor.shine(x + Math.sin(yaw) * T.reach < M.pumps.x0 - 0.4 ? BEAM : OFF);
      gabor.haloOn = x < M.pumps.x0;
      machines.pumpsOpen = Math.max(machines.pumpsOpen, x > M.pumps.x0 - G.opens ? Math.min(G.doorDeg, machines.pumpsOpen + (G.doorDeg / G.doorTime) * dt) : 0);
    }
    this.sound(reached, now, last);
  }
  private sound(reached: (at: number) => boolean, now: number, last: number): void {
    const { world, audio } = this, { machines } = world.mine;
    if (reached(P.slam)) { machines.pumpsOpen = 0; audio.play('iron_door', { at: ENGINE }); }
    if (now >= P.rumble && !this.running) { this.hum(true); audio.play('glass_rattle', { at: P.panes, volume: 0.8 }); }
    const shake = now - P.rumble;
    if (shake >= 0 && last - P.rumble <= P.shake.time) world.mine.rattle(shake < P.shake.time ? P.shake.by * (1 - shake / P.shake.time) * Math.sin(shake * 90) : 0);
    if (reached(P.knock)) for (let i = 0; i < 6; i++) audio.play('knock_pipe', { at: P.pipe, volume: P.knocks.volume, delay: i * P.knocks.every + (i > 2 ? P.knocks.pause : 0) });
  }
}

import { Vector3 } from 'three';
import { CARBIDE_LAMP, CHAPTER2, FIGURES, GARDEN as G, GROUND, HOUSE, WINDOWS, YARD } from '../config';
import type { Figure } from '../world/characters/loadFigure';
import { OUTSIDE, roomAt } from '../world/rooms';
import type { Chapter2Host } from './Chapter2Stage';

const living = WINDOWS.find((w) => w.id === 'living')!;
const FLAME = new Vector3(G.at.x, GROUND.level + G.height, G.at.z);
const direction = new Vector3();

/** Látja-e a játékos a lángot: arrafelé néz, és nincs köztük fal. A nappaliból csak az ablakon át. */
export function seesFlame(eye: { x: number; y: number; z: number }, yaw: number, pitch: number, blocked: (d: Vector3, distance: number) => boolean): boolean {
  direction.copy(FLAME).sub(eye);
  const distance = direction.length();
  direction.divideScalar(distance);
  const facing = -Math.sin(yaw) * Math.cos(pitch) * direction.x + Math.sin(pitch) * direction.y - Math.cos(yaw) * Math.cos(pitch) * direction.z;
  if (facing < Math.cos((G.lookDeg * Math.PI) / 180)) return false;
  const room = roomAt(eye.x, eye.z);
  if (room === OUTSIDE) return !blocked(direction, distance);
  if (room !== 'living') return false;
  const t = (HOUSE.depth - eye.z) / direction.z, x = eye.x + direction.x * t, y = eye.y + direction.y * t;
  return Math.abs(x - living.x) < living.width / 2 && y > living.sill && y < living.sill + living.height;
}

/** 8.5: a láng a kerítés túloldalán. Marci bácsi alakja és lámpája játssza, így új fény nem kerül a jelenetbe. */
export class GardenStage {
  active = false;
  private time = 0;
  private seen = Infinity;
  private out = Infinity;
  private lit = false;
  private said = false;
  private silent = false;
  private readonly lamp = new Vector3();
  private readonly rest = new Vector3();

  constructor(private readonly host: Chapter2Host) {}

  /** Az eloltás óta eltelt idő; előtte végtelen negatív. */
  private get after(): number { return this.time - this.out; }
  get black(): boolean { return this.active && this.after >= G.black; }
  get title(): boolean { return this.active && this.after >= G.title; }
  /** Ég-e a láng. */
  get burning(): boolean { return this.active && this.lit && this.out === Infinity; }

  begin(): void {
    const { host } = this;
    this.active = this.lit = this.said = this.silent = false;
    this.time = 0;
    this.seen = this.out = Infinity;
    host.world.snowfall.setDensity(1);
    host.world.dullGlass();
    host.wind(1, 0);
  }

  start(who: Figure): void {
    this.begin();
    this.active = true;
    who.place(G.at.x, G.at.z, Math.PI);
    // Az arca a ház felé, az ablak felé fordul.
    who.walk.yaw = Math.atan2(living.x - G.at.x, living.z - G.at.z);
    who.dim = G.dim;
    who.lookAt = undefined;
    who.lampRaise = G.raise;
    const lamp = who.lamp!;
    lamp.burning = 0;
    lamp.glare = G.glare;
    this.rest.copy(lamp.light.position);
    this.host.world.dullGlass(G.glass);
    this.host.wind(G.wind, G.calm);
  }

  update(dt: number, who: Figure): void {
    const { host } = this, { world, audio, eye, view, subtitles } = host, lamp = who.lamp!;
    this.time += dt;
    world.snowfall.setDensity(1 + (G.snow - 1) * Math.min(1, this.time / G.calm));
    if (!this.lit && this.time >= G.light) {
      this.lit = true;
      lamp.burning = 1;
      audio.play('lamp_light', { at: FLAME });
    }
    const sees = this.burning && seesFlame(eye, view.yaw, view.pitch, (d, distance) => world.solid.raycast(eye, d, distance) < distance - 1);
    if (sees && this.seen === Infinity) this.seen = this.time;
    if (this.burning && this.seen !== Infinity && !this.said && !subtitles.busy) { this.said = true; subtitles.say('lamp.see'); }
    const near = Math.hypot(eye.x - G.at.x, eye.z - G.at.z) < G.near;
    if (this.burning && (near || this.time - this.seen >= G.seenFor)) {
      this.out = this.time;
      // Aki közben odamegy, annál a megkezdett gondolat a lánggal együtt szakad meg.
      subtitles.clear();
      lamp.burning = 0;
      audio.play('lamp_out', { at: FLAME });
      who.go(...(eye.z > YARD.gate.z || Math.hypot(eye.x - YARD.gate.x, eye.z - YARD.gate.z) < G.gateNear ? G.away.west : G.away.east));
    }
    // Akit messziről néznek, sötétben elsétál; aki elé kimennek, az elfut.
    if (near && this.out < Infinity && !who.walk.haste) { who.walk.pace = FIGURES.marci.run.pace; who.walk.haste = G.haste; who.dim = G.fleeing; }
    who.lampRaise = this.burning ? G.raise : 0;
    const steps = Math.floor(who.strides);
    who.update(dt, eye, world.probes, world.shownLamps());
    if (Math.floor(who.strides) > steps) audio.play('npc_snow', { at: who.object.position, rate: CHAPTER2.stepRate });
    this.sweep(lamp);
    if (this.after - dt < G.line && this.after >= G.line) subtitles.say('lamp.out');
    if (this.black && !this.silent) { this.silent = true; audio.setGroup('ambient', 0, 0.2); }
    if (this.after >= G.end) { this.active = false; host.finish('lamp'); }
  }

  /** Ha a játékos nem néz oda, a láng megmozdul: 0..1, ahol a mozdulat tart; különben 0. */
  private get sweeping(): number {
    const since = this.time - G.unseen - G.light;
    if (!this.burning || this.seen !== Infinity || since < 0) return 0;
    const at = (since % G.sweep.every) / G.sweep.time;
    return at < 1 ? at : 0;
  }

  /** A láng fénye átsuhan a nappali ablakán. Árnyékot nem vet, ezért csak annak, aki a nappaliban van. */
  private sweep({ object, light }: NonNullable<Figure['lamp']>): void {
    const { eye } = this.host, at = roomAt(eye.x, eye.z) === 'living' ? this.sweeping : 0, { from, to, y, z, intensity, distance } = G.sweep;
    light.distance = at === 0 ? CARBIDE_LAMP.distance : distance;
    if (at === 0) { light.position.copy(this.rest); return; }
    this.lamp.set(from + (to - from) * at, y, z);
    light.position.copy(object.worldToLocal(this.lamp));
    light.intensity = intensity * Math.sin(at * Math.PI);
  }
}

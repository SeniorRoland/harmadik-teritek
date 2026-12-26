import { PROLOGUE as P } from '../config';
import { roadCenter, roadYaw } from '../world/road';

export type ProloguePhase =
  | 'off' | 'drive' | 'stuck' | 'quit' | 'exit' | 'leave'
  | 'trunk' | 'carry' | 'placed' | 'beep' | 'sms' | 'walk' | 'out' | 'title' | 'arrived';
export type PrologueEffect = 'stall' | 'getOut' | 'takeTriangle' | 'putTriangle' | 'beep' | 'arrive';

export interface PrologueOutput { say(textId: string): void; effect(id: PrologueEffect): void }
/** A játékos helye és nézésiránya, meg a gáz: előre 1, hátra −1. `talking`: felirat látszik. */
export interface PrologueInput { x: number; z: number; yaw: number; throttle: number; talking: boolean }

/** Az autó állapota. `yaw`: elfordulás a +X iránytól; `spin`: a kipörgő kerék, 0..1; `rev`: fordulatszám, 0..1. */
export interface CarPose { x: number; z: number; yaw: number; roll: number; pitch: number; lift: number; speed: number; steer: number; spin: number; rev: number; travelled: number }

const SEATED: readonly ProloguePhase[] = ['drive', 'stuck', 'quit', 'exit', 'leave'];
const INTRO = Object.entries(P.intro);
const { drive: D, tries: T } = P;
const DRIVE_TIME = D.cruise + D.brake;
/** Egyenletesen lassul, ezért a fékút a sebesség és az idő szorzatának fele. */
const LENGTH = D.speed * (D.cruise + D.brake / 2);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** A prológus menete, megjelenítés nélkül: út, elakadás, elakadásjelző, SMS, elindulás gyalog (SPEC 8.0). */
export class Prologue {
  phase: ProloguePhase = 'off';
  /** Az aktuális szakaszban eltelt idő. */
  time = 0;
  attempts = 0;
  readonly car: CarPose = { x: P.stop.x, z: P.stop.z, yaw: 0, roll: 0, pitch: 0, lift: 0, speed: 0, steer: 0, spin: 0, rev: 0, travelled: LENGTH };
  prompt: string | undefined;
  /** Mennyire van a szem előtt a telefon, 0..1. */
  phone = 0;
  private clock = 0;
  /** Hány bemutató mondat hangzott el. */
  private told = 0;
  private skipped = false;
  private push = 0;
  private direction = 0;
  private rest = 0;
  private idle = 0;
  private spent = false;
  /** Dani magától próbálkozik, mert a játékos nem nyom semmit. */
  private idleTry = false;

  constructor(private readonly out: PrologueOutput) {}

  get active(): boolean { return this.phase !== 'off'; }
  get seated(): boolean { return SEATED.includes(this.phase); }
  /** Dani áll: ül, a telefont olvassa, vagy éppen vált a kép. */
  get frozen(): boolean { return this.seated || this.phase === 'sms' || this.phase === 'out' || this.phase === 'title'; }
  /** Látszik-e a játék címe. A képváltás után a feketével együtt halványul el. */
  get title(): boolean { return this.phase === 'title' || (this.phase === 'arrived' && !this.skipped); }
  get canSkip(): boolean { return this.seated && this.phase !== 'leave'; }
  /** Mennyire fekete a kép. */
  get darkness(): number {
    switch (this.phase) {
      case 'drive': return 1 - clamp01((this.time - P.fadeIn.from) / (P.fadeIn.to - P.fadeIn.from));
      case 'leave': case 'out': return clamp01(this.time / P.cut);
      case 'title': return 1;
      case 'trunk': return 1 - clamp01(this.time / P.cut);
      case 'arrived': return 1 - clamp01(this.time / P.open);
      default: return 0;
    }
  }

  start(): void {
    this.go('drive');
    this.attempts = this.clock = this.phone = this.push = this.rest = this.idle = 0;
    this.told = 0;
    this.spent = this.skipped = false;
    this.moveCar();
  }

  /** Azonnal véget ér; az autó az elakadás helyén marad. */
  stop(): void { this.go('off'); this.phone = 0; }

  /** Az utcára visz, a cím nélkül. */
  skip(): void { if (this.canSkip) { this.skipped = true; this.go('out'); } }

  act(): void {
    if (this.phase === 'exit') this.go('leave');
    else if (this.phase === 'sms') {
      if (this.time < P.phoneRaise + P.readAtLeast) return;
      this.go('walk');
      this.out.say('prologue.invited');
      this.out.say('prologue.onFoot');
    } else if (this.prompt === 'action.takeTriangle') { this.go('carry'); this.out.effect('takeTriangle'); }
    else if (this.prompt === 'action.putTriangle') { this.go('placed'); this.out.effect('putTriangle'); }
  }

  update(dt: number, input: PrologueInput): void {
    if (this.phase === 'off') return;
    this.time += dt;
    this.clock += dt;
    if (this.seated) this.moveCar();
    this.prompt = this.phase === 'exit' ? 'action.getOut' : undefined;
    const raise = dt / P.phoneRaise;
    this.phone = clamp01(this.phone + (this.phase === 'sms' ? raise : -raise));
    switch (this.phase) {
      case 'drive': {
        const next = INTRO[this.told];
        if (next && this.time >= next[1]) { this.told++; this.out.say(`prologue.${next[0]}`); }
        if (this.time >= DRIVE_TIME) { this.go('stuck'); this.out.effect('stall'); this.moveCar(); }
        break;
      }
      case 'stuck': this.struggle(dt, input.throttle); break;
      case 'quit': if (this.time >= P.quitPause) this.go('exit'); break;
      case 'leave': if (this.time >= P.cut) { this.go('trunk'); this.out.effect('getOut'); } break;
      case 'trunk': this.settle(); if (!this.early(input) && this.atTrunk(input)) this.prompt = 'action.takeTriangle'; break;
      case 'carry': if (!this.early(input) && behindCar(input)) this.prompt = 'action.putTriangle'; break;
      case 'placed': if (this.time >= P.beepAfter) { this.go('beep'); this.out.effect('beep'); } break;
      case 'beep': if (this.time >= P.phoneAfter) this.go('sms'); break;
      case 'sms': if (this.time >= P.readAtMost) this.act(); break;
      // Dani végigmondja a gondolatait, a cím csak utána jön.
      case 'walk': if (input.x > P.stop.x + P.leaveAt && !input.talking) this.go('out'); break;
      case 'out': if (this.time >= P.cut) { if (this.skipped) this.arrive(); else this.go('title'); } break;
      case 'title': if (this.time >= P.title) this.arrive(); break;
      case 'arrived': if (this.time >= P.open) this.stop(); break;
    }
  }

  private arrive(): void { this.go('arrived'); this.phone = 0; this.out.effect('arrive'); }

  private go(phase: ProloguePhase): void { this.phase = phase; this.time = 0; this.prompt = undefined; }

  /** Aki a jelző nélkül indul el, azt is utoléri az üzenet. */
  private early(input: PrologueInput): boolean {
    if (input.x < P.stop.x + P.earlyAt) return false;
    this.go('placed');
    return true;
  }

  private atTrunk({ x, z, yaw }: PrologueInput): boolean {
    const dx = P.stop.x - P.trunk.back - x, dz = P.stop.z - z, far = Math.hypot(dx, dz);
    return far < P.trunk.reach && (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) > 0.6 * far;
  }

  /** Nyomott gázra kipörög a kerék. A próba elengedéskor vagy a leghosszabb idő után ér véget. */
  private struggle(dt: number, throttle: number): void {
    this.rest = Math.max(0, this.rest - dt);
    if (throttle === 0) this.spent = false;
    this.idle = throttle === 0 && this.push === 0 ? this.idle + dt : 0;
    const wait = this.attempts === 0 ? T.idle : T.idle / 3, auto = this.idle >= wait || (this.idleTry && this.push > 0);
    const gas = throttle !== 0 && !this.spent ? throttle : auto ? 1 - 2 * (this.attempts % 2) : 0;
    this.idleTry = auto && throttle === 0;
    if (gas !== 0 && this.rest === 0 && this.push < T.max) {
      this.push += dt;
      this.direction = gas;
      return;
    }
    if (this.push === 0) return;
    const counted = this.push >= T.min;
    this.spent = throttle !== 0;
    this.push = this.idle = 0;
    this.idleTry = false;
    this.rest = T.pause;
    if (!counted) return;
    this.attempts++;
    if (this.attempts === 1) this.out.say('prologue.tryAgain');
    if (this.attempts < T.count) return;
    this.go('quit');
    this.out.say('prologue.giveUp');
  }

  private settle(): void { this.car.spin = this.car.rev = this.car.speed = 0; }

  private moveCar(): void {
    const { car, clock } = this, driving = this.phase === 'drive';
    const t = driving ? Math.min(this.time, DRIVE_TIME) : DRIVE_TIME, slowing = Math.max(0, t - D.cruise);
    car.travelled = D.speed * (t - (slowing * slowing) / (2 * D.brake));
    car.speed = driving ? D.speed * (1 - slowing / D.brake) : 0;
    const base = P.stop.x - LENGTH + car.travelled, k = car.speed / D.speed;
    // Csúszós út: a kocsi lassan úszik a nyomban, fékezéskor kitör a fara.
    const skid = driving ? Math.sin((slowing / D.brake) * Math.PI) : 0;
    const trying = this.phase === 'stuck' && this.push > 0, effort = trying ? Math.min(1, this.push / 0.5) : 0;
    const rock = effort * T.rock * (0.55 + 0.45 * Math.sin(this.push * 7)) * this.direction;
    car.x = base + rock;
    car.z = roadCenter(base) + k * 0.12 * Math.sin(clock * 0.9);
    car.yaw = roadYaw(base) + k * 0.018 * Math.sin(clock * 1.3 + 1) + 0.09 * skid + effort * 0.012 * Math.sin(this.push * 9);
    car.steer = -(roadYaw(base + 4) - roadYaw(base)) * 5 * k + k * 0.07 * Math.sin(clock * 1.3) - skid * 0.7;
    car.lift = k * (0.012 * Math.sin(clock * 11) + 0.018 * Math.sin(clock * 4.3)) + effort * 0.012 * Math.sin(clock * 31);
    car.pitch = k * 0.007 * Math.sin(clock * 5.1) - (driving ? 0.02 * clamp01(slowing) * k : 0) + rock * 0.12;
    car.roll = k * 0.01 * Math.sin(clock * 3.7 + 2) + effort * 0.008 * Math.sin(clock * 23);
    car.spin = effort;
    car.rev = this.seated && this.phase !== 'exit' && this.phase !== 'leave' ? 0.18 + 0.32 * k + 0.7 * effort * (0.8 + 0.2 * Math.sin(this.push * 7)) : 0.18;
  }
}

const behindCar = ({ x, z }: PrologueInput): boolean => {
  const back = P.stop.x - x;
  return back >= P.triangle.min && back <= P.triangle.max && Math.abs(z - P.stop.z) < P.road.half;
};

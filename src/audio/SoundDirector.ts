import type { Vector3Like } from 'three';
import { ATTIC, AUDIO, KNOCK_TIMELINE as T, PLACEMENTS, PLAYER, REFLECTION, SWITCH, SWITCHES, WINDOWS } from '../config';
import type { PlayerController } from '../player/PlayerController';
import type { CarPose, PrologueEffect } from '../sequences/Prologue';
import type { SequenceEffect } from '../sequences/Sequencer';
import type { ClueId } from '../story/types';
import type { Door } from '../world/Door';
import { CELLAR_ROOM, isUnderground, LOFT, OUTSIDE, roomAt, TUNNEL_ROOM } from '../world/rooms';
import { atMine, COMPRESSOR_ROOM, CONTAINER_ROOM, DISPATCH_ROOM, PLANT_ROOM } from '../world/mine/plan';
import type { World } from '../world/World';
import type { SoundGroup, SoundId } from './soundbank';

export interface PlayOptions { at?: Vector3Like; volume?: number; /** Lejátszási sebesség, ezzel a hangmagasság is. */ rate?: number; /** Másodperc, a hangkártya óráján pontosan ütemezve. */ delay?: number }

/** Amit a hangrendező a hangmotortól vár. */
export interface SoundOutput {
  play(id: SoundId, options?: PlayOptions): void;
  setGroup(group: SoundGroup, level: number, seconds?: number): void;
  /** `rate`: a hang sebessége és magassága; elhagyva nem változik. */
  setLoop(id: SoundId, level: number, seconds?: number, rate?: number): void;
  /** A rádió hangereje ennyi ideig szaggat. */
  flutterRadio(seconds: number): void;
}

const { knockSource, table, photo, familyPhoto } = PLACEMENTS;
const DOOR_HEIGHT = 1;
const living = WINDOWS.find((w) => w.id === 'living')!;
const WINDOW: Vector3Like = { x: living.x, y: living.sill + living.height / 2, z: living.z };

/** Az elakadást segítő hangok: ajtó nyikorgása, keret koccanása (SPEC 5). */
const HINTS: Readonly<Partial<Record<ClueId, { id: SoundId; at: Vector3Like }>>> = {
  table: { id: 'glass_rattle', at: { x: table.x, y: 0.8, z: table.z } },
  photo: { id: 'door_open', at: photo },
  backDoor: { id: 'door_locked', at: { x: 7, y: DOOR_HEIGHT, z: 0 } },
  familyPhoto: { id: 'glass_rattle', at: familyPhoto },
};

/** Eldönti, mikor mi szóljon: lépések, ajtók, szél, jelenetek. A lejátszást a hangmotor végzi. */
export class SoundDirector {
  private steps = 0;
  private outside: boolean | undefined;
  /** Padlás, pince vagy táró; a házban és az udvaron üres. */
  private level = '';
  private seated = false;
  /** A bányaüzemnél jár. */
  private away = false;
  /** Mennyire fúj a szél, 0..1. */
  private wind = 1;
  private readonly doors: { door: Door; open: boolean; shut: boolean }[];

  constructor(world: World, private readonly player: PlayerController, private readonly out: SoundOutput) {
    this.doors = [...world.doors, ...world.mine.doors].map((door) => ({ door, open: door.isOpen, shut: door.angle === 0 }));
  }

  /** Betöltés után: a mostani állapot az új kiindulás, nem szólal meg. */
  sync(): void {
    for (const d of this.doors) { d.open = d.door.isOpen; d.shut = d.door.angle === 0; }
    this.steps = this.stepCount();
  }

  update(): void {
    const { x, y, z } = this.player.position;
    const room = roomAt(x, z, y);
    this.updateWind(room === OUTSIDE, atMine(x));
    this.updateLevel(room === LOFT || isUnderground(room) ? room : '');
    this.updateSteps(room);
    for (const d of this.doors) {
      // A pinceajtónak saját hangja van.
      if (d.door.id === 'cellar') continue;
      const open = d.door.isOpen, shut = d.door.angle === 0;
      const iron = d.door.def.outside === undefined ? undefined : d.door.id === 'mine-container' ? 'container_door' : 'iron_door';
      if (open && !d.open) this.playDoor(iron ?? 'door_open', d.door);
      if (iron ? d.open && !open : shut && !d.shut) this.playDoor(iron ?? 'door_close', d.door);
      d.open = open;
      d.shut = shut;
    }
  }

  locked(door: Door): void { this.playDoor('door_locked', door); }

  lightSwitch(room: string): void {
    const s = SWITCHES.find((x) => x.room === room);
    if (s) this.out.play('light_switch', { at: { x: s.x, y: SWITCH.height, z: s.z } });
  }

  setRadio(on: boolean): void { this.out.setGroup('radio', on ? 1 : 0); }

  /** A fotóillesztés zúgása a közelség (0..1) szerint. */
  alignHum(score: number): void { this.out.setLoop('align_hum', score * score, AUDIO.humFade); }

  hintSound(clue: ClueId): void {
    const hint = HINTS[clue];
    if (hint) this.out.play(hint.id, { at: hint.at, volume: AUDIO.hintVolume });
  }

  /** Dani az autóban: a motor a fordulatszámot követi, kint tompább a szél. `undefined`: az autó áll, a motor nem jár. */
  drive(car: CarPose | undefined): void {
    const { engine: e } = AUDIO, { out } = this;
    if (car) {
      out.setLoop('engine_loop', e.quiet + (1 - e.quiet) * car.rev, e.fade, e.idle + (e.full - e.idle) * car.rev);
      out.setLoop('wheel_spin', car.spin, e.fade);
    } else if (this.seated) {
      out.setLoop('engine_loop', 0, e.fade);
      out.setLoop('wheel_spin', 0, e.fade);
    }
    if (this.seated === (car !== undefined)) return;
    this.seated = car !== undefined;
    out.setLoop('wind_out', this.seated ? e.cabinWind : this.outside ? 1 : 0, AUDIO.windFade);
  }

  prologue(id: PrologueEffect): void {
    if (id === 'getOut' || id === 'takeTriangle') this.out.play('car_door');
    if (id === 'beep') this.out.play('sms_beep');
  }

  effect(id: SequenceEffect): void {
    const { out } = this;
    switch (id) {
      case 'rumble': out.play('rumble', { at: knockSource }); break;
      case 'glassRattle': out.play('glass_rattle', { at: { x: table.x, y: 0.8, z: table.z } }); break;
      case 'radioCrackle': out.flutterRadio(T.radioOff - T.radioCrackle); break;
      case 'radioOff': out.setGroup('radio', 0); break;
      case 'ambientDuck': out.setGroup('ambient', T.ambientLevel, T.ambientDuckTime); break;
      case 'silence':
        out.setGroup('ambient', 0, T.silenceFade);
        out.play('breath');
        break;
      case 'firstKnocks': this.knock(T.firstKnockGain); break;
      case 'secondKnocks': this.knock(T.secondKnockGain); break;
      case 'ambientReturn': out.setGroup('ambient', 1, T.ambientReturnTime); break;
      case 'iceCrack': out.play('ice_crack', { at: WINDOW }); break;
      case 'lastKnock': out.play('knock_pipe', { at: knockSource, volume: REFLECTION.knockGain }); break;
      case 'cutToBlack': out.setGroup('ambient', 0, REFLECTION.silenceTime); break;
      case 'reflectionStart': case 'fireFlare': case 'dust': case 'approach': case 'doorbell': case 'callIn': break;
    }
  }

  /** A ritmus kötött, ezért egyszerre ütemezzük mindhárom ütést. */
  private knock(volume: number): void {
    for (let i = 0; i < T.knockCount; i++) {
      const delay = i * T.knockInterval;
      this.out.play('knock_pipe', { at: knockSource, volume, delay });
      this.out.play('knock_boom', { at: knockSource, volume, delay });
    }
    // A csörgés hossza lefedi mindhárom ütést.
    this.out.play('glass_rattle', { at: { x: table.x, y: 0.8, z: table.z }, volume: volume * T.rattleGain });
  }

  private playDoor(id: SoundId, door: Door): void {
    this.out.play(id, { at: { x: door.x, y: DOOR_HEIGHT + (door.def.y ?? 0), z: door.z } });
  }

  /** A szél erőssége; 0 közelében elül. */
  setWind(level: number, seconds: number): void {
    if (level === this.wind) return;
    this.wind = level;
    if (this.outside === undefined) return;
    if (this.away) return;
    this.out.setLoop('wind_out', this.outside ? level : 0, seconds);
    this.out.setLoop('wind_in', this.outside ? 0 : level * this.shelter, seconds);
    if (this.level === LOFT) this.out.setLoop('attic_wind', level, seconds);
  }

  /** Az erdő szele mélyebb, mint a falué; az üzem gépei és Gábor kályhája csak a bányánál szólnak. */
  private updateWind(outside: boolean, away: boolean): void {
    if (outside === this.outside && away === this.away) return;
    if (away !== this.away) for (const id of ['mercury_hum', 'stove_iron'] as const) this.out.setLoop(id, away ? 1 : 0, AUDIO.windFade);
    if (away || this.away) this.out.setLoop('forest_wind', away && outside ? 1 : 0, AUDIO.windFade);
    this.away = away;
    const seconds = this.outside === undefined ? 0 : AUDIO.windFade;
    this.outside = outside;
    this.out.setLoop('wind_out', outside && !away ? this.wind : 0, seconds);
    this.out.setLoop('wind_in', outside ? 0 : this.wind * this.shelter, seconds);
  }

  /** Mennyi hallatszik be a szélből: a padláson és a pincében kevesebb, a táróban semmi. */
  private get shelter(): number { return this.level === LOFT ? ATTIC.windIn : this.level === CELLAR_ROOM ? AUDIO.cellar.wind : this.level === TUNNEL_ROOM ? 0 : 1; }

  /** A tető alatt a saját szele szól, a falakon átszűrődő halkabb; lent a táró levegője. */
  private updateLevel(level: string): void {
    const was = this.level;
    if (level === was) return;
    this.level = level;
    if (level === LOFT || was === LOFT) this.out.setLoop('attic_wind', level === LOFT ? this.wind : 0, AUDIO.windFade);
    if (isUnderground(level) !== isUnderground(was)) this.out.setLoop('tunnel_air', isUnderground(level) ? 1 : 0, AUDIO.windFade);
    if (!this.outside) this.out.setLoop('wind_in', this.wind * this.shelter, AUDIO.windFade);
  }

  private updateSteps(room: string): void {
    const steps = this.stepCount();
    if (steps === this.steps) return;
    this.steps = steps;
    const { speed, eyeY, position } = this.player;
    const crouched = eyeY - position.y < (PLAYER.eyeHeight + PLAYER.crouchEyeHeight) / 2;
    const volume = crouched ? AUDIO.crouchStepVolume : speed > (PLAYER.walkSpeed + PLAYER.fastSpeed) / 2 ? AUDIO.fastStepVolume : 1;
    const tile = (AUDIO.tileRooms as readonly string[]).includes(room);
    this.out.play(room === OUTSIDE ? 'steps_snow' : room === CONTAINER_ROOM ? 'steps_metal' : room === PLANT_ROOM || room === COMPRESSOR_ROOM || room === DISPATCH_ROOM ? 'steps_concrete' : room === LOFT ? 'steps_plank' : room === CELLAR_ROOM ? 'steps_stone' : room === TUNNEL_ROOM ? 'steps_mud' : tile ? 'steps_tile' : 'steps_wood', { volume, rate: 1 + (Math.random() * 2 - 1) * AUDIO.stepRateSpread });
  }

  private stepCount(): number { return Math.floor(this.player.strides); }
}

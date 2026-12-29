import { type Vector3, Vector3 as Vec } from 'three';
import { CHAPTER3 as C, COAL_PRINTS, HUNT_TRIAL } from '../config';
import type { AnyStory } from '../core/StoryRunner';
import type { PlayerController } from '../player/PlayerController';
import { isAfterVisit, isChapter3, isHunted, type Story3Event } from '../story/chapter3/types';
import type { Door } from '../world/Door';
import { OUTSIDE, roomAt } from '../world/rooms';
import type { World } from '../world/World';
import type { HuntStage } from './HuntStage';

export interface VisitHost {
  readonly world: World;
  readonly player: PlayerController;
  readonly eye: Vector3;
  readonly hunt: HuntStage;
  story(): AnyStory;
  send(event: Story3Event): void;
  say(textId: string): void;
  wind(level: number, seconds: number): void;
  lampOff(room: string): void;
}

const CELLAR = new Vec(C.cellar.x, 1.2, C.cellar.z + 0.5);

const spot = ({ x, z }: { x: number; z: number }): Vec => new Vec(x, COAL_PRINTS.eye, z);
/** A két megállóhely, és ahonnan a nyomok odavezetnek. */
const STANDS = (['coalGirl', 'coalFront'] as const).map((id) => ({ id, at: spot(COAL_PRINTS.stands[id].at), via: spot(COAL_PRINTS.stands[id].via) }));

/** Az éjszakai látogatás a történetben (SPEC-3 8.2–8.4): eláll a szél, jön az alak, és utána nyitva marad a pinceajtó. */
export class Visit {
  /** A jelenet órája; negatív, amíg nem kezdődött el. */
  private clock = -1;
  private readonly place = { type: 'place' as const, up: false, nearCellar: false };
  private placed = false;

  constructor(private readonly host: VisitHost) {}

  /** Fejezetkezdéskor és betöltéskor. */
  begin(): void {
    this.clock = -1;
    this.placed = false;
  }

  private get beat(): string { const s = this.host.story(); return isChapter3(s) ? s.beat : ''; }

  update(dt: number): void {
    const { host } = this, { world, player, hunt, eye } = host, story = host.story();
    if (!isChapter3(story)) return;
    this.tellPlace();
    if (isHunted(story)) {
      if (!hunt.ready) return;
      const { visit: V } = C, before = this.clock, now = this.clock = Math.max(0, before) + dt, passed = (at: number) => before < at && now >= at;
      if (before < 0) host.wind(0, V.wind.stop);
      if (passed(V.turn)) hunt.begin(HUNT_TRIAL.seed ?? Math.floor(Math.random() * 1e9) + 1);
      if (passed(V.wind.back)) host.wind(V.wind.during, V.wind.fade);
      if (passed(V.steps) && roomAt(player.position.x, player.position.z, player.position.y) !== OUTSIDE) host.say('caption.steps');
      const him = hunt.intruder;
      if (story.beat === 'intruder' && now >= V.hall && him?.present && roomAt(him.who.walk.x, him.who.walk.z) !== 'pantry') host.send({ type: 'intruder:hall' });
      return;
    }
    if (!isAfterVisit(story)) return;
    host.wind(C.visit.wind.after, C.visit.wind.fade);
    const { chair } = world.props, { x, y, z } = player.position, { cellar } = C, away = Math.hypot(x - cellar.x, z - cellar.z);
    // Ha a körbejárás elmaradt, a széket akkor igazította meg, amikor Dani nem látta.
    if (!chair.up && roomAt(x, z, y) !== 'living' && !world.sees(eye, world.props.chair.object.position)) { chair.set(true); world.shadowsDirty = true; }
    // A megállóhelyek nyomai is így kerülnek a padlóra.
    for (const { id, at, via } of STANDS) if (!world.coalPrints.has(id) && !world.sees(eye, at) && !world.sees(eye, via)) world.coalPrints.stand(id);
    if (story.beat !== 'open' || world.inAttic || world.underground) return;
    if (away < cellar.seen && !story.flags['cellarSeen'] && world.sees(eye, CELLAR)) host.send({ type: 'cellar:seen' });
  }

  private tellPlace(): void {
    const { world, player, send } = this.host, { place } = this, room = roomAt(player.position.x, player.position.z, player.position.y), nearCellar = room === 'pantry' || room === 'kitchen';
    if (this.placed && place.up === world.inAttic && place.nearCellar === nearCellar) return;
    this.placed = true;
    place.up = world.inAttic;
    place.nearCellar = nearCellar;
    send(place);
  }

  /** Dani belülről fordítja el a kulcsot. Kizárva, amíg az alak tartja zárva, nem. */
  unlock(door: Door): boolean {
    if (!door.bolted || !isHunted({ beat: this.beat }) || this.host.hunt.eviction.active) return false;
    door.bolted = false;
    this.host.send({ type: 'front:unlocked' });
    return true;
  }

  evicted(): void { this.host.send({ type: 'intruder:evicted' }); }

  /** Lement: a zár nyitva marad, és csak a kamrában ég a lámpa. */
  gone(): void {
    const { world, player, lampOff, send } = this.host;
    if (!isHunted({ beat: this.beat })) return;
    world.doors.find((d) => d.id === 'front')!.bolted = false;
    // Amit Dani lát, az nem alszik el magától.
    if (world.inAttic || roomAt(player.position.x, player.position.z) === OUTSIDE) for (const room of world.litLamps()) if (room !== 'pantry') lampOff(room);
    send({ type: 'intruder:gone' });
  }
}

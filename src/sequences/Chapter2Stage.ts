import { type Object3D, Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER2 as C, CHARACTER, DECOR, GABOR, SPEAKERS } from '../config';
import { Conversation } from '../interact/Conversation';
import type { Thing2, ThingId } from '../world/propLayout';
import { DIALOGUES, offered } from '../story/chapter2/dialogues';
import type { PrintOffers } from '../interact/PrintMeasure';
import { BYE, CALL, CALL_END, GREETING, SEARCH } from '../story/chapter2/scenes';
import { isChapter2, MEASURED, type Story2Event, type Story2State } from '../story/chapter2/types';
import type { AnyStory } from '../core/StoryRunner';
import { Choices } from '../ui/Choices';
import type { Subtitles } from '../ui/Subtitles';
import { type Figure, loadFigure } from '../world/characters/loadFigure';
import type { Point } from '../world/characters/walk';
import type { Door } from '../world/Door';
import { OUTSIDE, roomAt } from '../world/rooms';
import { CAR_LIGHT } from '../world/streetLight';
import type { World } from '../world/World';
import { along, stepFigure } from './doorway';
import { GaborStage } from './GaborStage';
import { GardenStage } from './GardenStage';
import { Speech } from './Speech';

/** Marci bácsi útja a fejezetben. */
type Phase = 'away' | 'toDoor' | 'door' | 'stare' | 'greet' | 'toTable' | 'pour' | 'toPost' | 'post' | 'toShed' | 'shed' | 'toWell' | 'well'
  /** A búcsú: odamegy a játékoshoz, megvárja, elköszön, elmegy. */
  | 'toBye' | 'byeWait' | 'bye' | 'leaving' | 'garden';
type CallPhase = 'none' | 'dial' | 'talk' | 'cut';

export interface Chapter2Host {
  readonly world: World;
  readonly audio: AudioEngine;
  readonly subtitles: Subtitles;
  /** A játékos szeme. */
  readonly eye: Vector3;
  /** Merre néz. */
  readonly view: { readonly yaw: number; readonly pitch: number };
  story(): AnyStory;
  sequence(): string | undefined;
  steady(): boolean;
  send(event: Story2Event): void;
  finish(sequence: string): void;
  /** Valaki más nyúl a villanykapcsolóhoz. */
  lampOn(room: string): void;
  /** Megvan-e már a nyom. */
  known(clue: string): boolean;
  /** A szél erőssége, 0..1, ennyi másodperc alatt. */
  wind(level: number, seconds: number): void;
  /** Hívás vagy párbeszéd kezdődik, illetve ér véget. */
  busy(on: boolean): void;
}

/** Innen nézve a figura nincs jelen: a lámpája így is a jelenetben marad, mert új fény minden anyagot újrafordítana. */
const PARKED = -80;
const last = <T>(list: readonly T[]): T => list[list.length - 1]!;
const BELL = { x: DECOR.bell.x, y: 2.2, z: DECOR.bell.z - 0.35 } as const;

/** Áll, és lehet hozzá szólni. */
const WAITS: readonly Phase[] = ['post', 'shed', 'well'];
/** A keresés közben: innen indul a búcsú. */
const SEARCHING: readonly Phase[] = ['post', 'toShed', 'shed', 'toWell', 'well'];

/** A 2. fejezet jelenetei: a hívás, a csengő, Marci bácsi érkezése, a beszélgetés vele, a keresés és a búcsúja. Gábor és a kerti lámpa külön színpad. */
export class Chapter2Stage {
  who: Figure | undefined;
  phase: Phase = 'away';
  readonly conversation: Conversation;
  private readonly speech: Speech;
  private call: CallPhase = 'none';
  private time = 0;
  private steps = 0;
  private near = 0;
  /** Ami az ajtóig még hátravolt, amikor a játékos kint elé ment. */
  private rest: readonly Point[] = [];
  /** Marci bácsi mikor szólt utoljára a kabát miatt, és a játékos hol állt az előző képkockában. */
  private sinceWarning = Infinity;
  private lastZ = Infinity;
  /** Indulás előtt már szólt a kabát miatt. */
  private told = false;
  /** A keresésnél: a mostani helyről már szólt, és mennyi ideje nincs a közelében a játékos, aki ezt a helyet már megnézte. */
  private commented = false;
  private waited = 0;
  /** A hókotró feltűnése óta eltelt idő. */
  private visit = 0;
  readonly gabor: GaborStage;
  readonly garden: GardenStage;
  private loading: Promise<void> | undefined;
  private readonly front: Door;
  private readonly table = new Vector3(C.table.x, C.table.y, C.table.z);
  private readonly flame = new Vector3();
  private readonly things = new Set<ThingId>();
  private readonly offers: PrintOffers = {};

  constructor(private readonly host: Chapter2Host) {
    this.front = host.world.doors.find((d) => d.id === 'front')!;
    this.speech = new Speech(host.subtitles);
    this.gabor = new GaborStage(host, this.speech);
    this.garden = new GardenStage(host);
    const choices = new Choices();
    this.conversation = new Conversation(this.speech, {
      known: () => this.state() ?? { clues: [], asked: [] },
      answered: (id) => host.send({ type: 'question:answered', id }),
      show: (list, selected) => choices.show(list, selected),
      closed: () => host.busy(false),
    });
  }

  /** A szereplő betöltése; ismételt hívása ártalmatlan. */
  load(): Promise<void> {
    return this.loading ??= Promise.all([loadFigure('marci'), this.gabor.load()]).then(([who]) => {
      this.who = who;
      const { world } = this.host;
      // Egyszer beáll az ajtóba, hogy az anyagai a végleges árnyalóval forduljanak le.
      who.place(C.door.x, C.door.z, Math.PI);
      who.update(0, this.host.eye, world.probes, world.shownLamps());
      this.arrange();
    });
  }

  /** Ami a jelenetbe kerül, ha betöltött. */
  get objects(): Object3D[] { return [this.who?.object, this.gabor.who?.object, this.gabor.plow.object].filter((o) => o !== undefined); }

  /** Fejezetkezdéskor és betöltéskor: mindenki a helyére áll. A `story.start` előtt hívd. */
  begin(story: Story2State): void {
    this.speech.clear();
    this.conversation.close();
    this.call = 'none';
    this.time = this.near = 0;
    this.rest = [];
    this.sinceWarning = this.lastZ = Infinity;
    this.told = false;
    this.waited = this.visit = 0;
    this.garden.begin();
    this.gabor.begin(story);
    const { beat, flags, clues } = story, seen = clues.includes('woodshed');
    // Aki mindkét helyet megnézte, annak már szólt.
    this.commented = seen && clues.includes('well');
    this.phase = beat === 'marci' ? (flags['arrived'] ? 'post' : 'stare') : beat === 'search' ? (!flags['coat'] ? 'post' : !seen ? 'toShed' : this.commented ? 'well' : 'toWell') : beat === 'gabor' && !clues.includes('heard') ? 'well' : 'away';
    this.host.world.props.tea.visible = this.phase === 'post' || !['call', 'alone', 'doorbell', 'marci'].includes(beat);
    if (this.phase === 'stare' && !this.front.isOpen) this.front.setOpen();
    this.arrange();
    this.walked(story);
  }

  /** A 3. fejezetben egyik szereplő sincs jelen; a termosz és a bögre az asztalon marad. */
  retire(): void {
    this.speech.clear();
    this.conversation.close();
    this.call = 'none';
    this.garden.begin();
    this.gabor.leave();
    this.vanish();
    this.host.world.props.tea.visible = true;
  }

  /** A játékos nem mozdulhat: telefonál vagy beszélget. */
  get frozen(): boolean { return this.call !== 'none' || this.conversation.active; }

  /** A most megnézhető új tárgyak. */
  targets(): ReadonlySet<ThingId> {
    const { things } = this, s = this.state();
    things.clear();
    if (!s) return things;
    if (!s.flags['coat']) things.add('coat');
    if (s.beat === 'call' && this.call === 'none') things.add('phone');
    if (this.host.world.props.tea.visible && !s.clues.includes('cup')) things.add('cup');
    if (s.asked.includes('m.boots') && !s.clues.includes('bejgli')) things.add('bejgli');
    if (s.beat === 'search') for (const place of ['woodshed', 'well'] as const) if (!s.clues.includes(place)) things.add(place);
    return things;
  }

  /** A most megmérhető nyomok. Mindegyik egyszer; Marci bácsié azután, hogy bemutatkozott. */
  prints(): PrintOffers | undefined {
    const s = this.state(), { offers } = this, { world } = this.host;
    if (!s || s.beat === 'call') return undefined;
    offers.old = s.flags[MEASURED.old] ? undefined : world.arrival;
    offers.marci = s.flags[MEASURED.marci] || !s.flags['arrived'] ? undefined : world.bootPrints.prints;
    offers.own = s.flags[MEASURED.own] ? undefined : world.ownPrints.prints;
    return offers;
  }

  /** Akivel most beszélni lehet. */
  person(): Point | undefined {
    const s = this.state();
    const gabor = s && this.gabor.person(s);
    if (gabor) return gabor;
    if (!s || s.beat === 'gabor' || !this.who || !WAITS.includes(this.phase)) return undefined;
    return offered(DIALOGUES.marci, s.clues, s.asked).length ? this.who.walk : undefined;
  }

  talk(): void {
    this.host.busy(true);
    this.conversation.open(this.state()?.beat === 'gabor' ? DIALOGUES.gabor : DIALOGUES.marci);
  }

  use(thing: Thing2): void {
    if (thing === 'phone') this.host.send({ type: 'phone:used' });
    else if (thing === 'coat') this.host.send({ type: 'coat:taken' });
    else this.host.send({ type: 'clue:found', id: thing });
  }

  /** Marci bácsi bent van, Danin pedig nincs kabát: nem engedi ki. */
  private get keepsIn(): boolean {
    return !this.state()?.flags['coat'] && (this.phase === 'toTable' || this.phase === 'pour' || this.phase === 'toPost' || this.phase === 'post');
  }

  /** Igaz, ha a játékos ezt az ajtót most nem nyithatja ki. */
  refuses(door: Door): boolean {
    if (door !== this.front || door.isOpen || !this.state() || !this.keepsIn || this.host.eye.z > C.coat.line) return false;
    this.warn();
    return true;
  }

  /** Nyitva maradt ajtón sem mehet ki. A játékos mozgása után hívd. */
  holdInside(position: Vector3): void {
    if (this.state() && this.keepsIn && this.lastZ <= C.coat.line && position.z > C.coat.line) {
      position.z = C.coat.line;
      this.warn();
    }
    this.lastZ = position.z;
  }

  /** Hamis, ha most nem szólalhat meg. */
  private warn(): boolean {
    if (this.sinceWarning < C.coat.again || this.speech.busy || this.conversation.active) return false;
    this.sinceWarning = 0;
    this.speech.play([{ who: 'marci', textId: 'marci.coat' }]);
    return true;
  }

  press(code: string): void {
    if (this.conversation.active) this.conversation.press(code);
    // A tárcsázás és a bontott vonal hangja nem léptethető át, csak a mondatok.
    else if (this.host.subtitles.busy && (code === 'KeyE' || code === 'Mouse0')) this.speech.skip();
  }

  /** Elindul az utcán a ház felé. */
  approach(): void {
    if (!this.who) return;
    this.phase = 'toDoor';
    this.arrange();
    this.walk('toDoor', C.fromGate.slice(1));
  }

  ring(): void {
    const { audio, subtitles } = this.host;
    if (this.front.isOpen) this.front.toggle();
    if (this.phase !== 'door') { this.phase = 'door'; this.arrange(); }
    audio.play('doorbell', { at: BELL });
    subtitles.say('caption.doorbell');
  }

  callIn(): void { this.speech.play([{ who: 'man', textId: 'marci.bell' }]); }

  /** A felirat megjelent. Hamis, ha nem élő szereplő mondja. */
  spoke(text: string, who: string | undefined): boolean {
    const { audio } = this.host;
    if (who === 'operator') audio.speak(text, SPEAKERS.operator);
    if (who !== 'gabor') this.gabor.who?.speak('', 1);
    if (who === 'gabor' && this.gabor.who) { this.who?.speak('', 1); this.gabor.spoke(text); return true; }
    if (who !== 'marci' || !this.who) { this.who?.speak('', 1); return who === 'operator'; }
    this.who.speak(text, SPEAKERS.marci.pace);
    audio.speak(text, SPEAKERS.marci, this.who.eye);
    return true;
  }

  update(dt: number): void {
    this.speech.update(dt);
    this.conversation.update();
    this.time += dt;
    this.sinceWarning += dt;
    const sequence = this.host.sequence();
    if (sequence === 'call') this.playCall();
    if (sequence === 'arrival' && this.phase === 'door') this.next('stare');
    if (sequence === 'arrival' && this.phase === 'away') { this.next('stare'); this.arrange(); }
    const state = this.state();
    if (!state) return;
    if (sequence === 'visit' && !state.clues.includes('heard')) this.sayGoodbye(dt);
    if (sequence === 'lamp' && this.who && this.phase !== 'garden') { this.vanish(); this.phase = 'garden'; this.garden.start(this.who); }
    if (this.phase === 'garden') { if (this.garden.active) this.garden.update(dt, this.who!); }
    else if (this.who && this.phase !== 'away') this.playMarci(this.who, dt);
    this.gabor.update(dt, sequence, this.who && this.phase !== 'away' ? (this.phase === 'leaving' ? this.who.walk.z : -Infinity) : undefined, state);
  }

  private state(): Story2State | undefined {
    const s = this.host.story();
    return isChapter2(s) ? s : undefined;
  }

  private playCall(): void {
    const { audio, busy, finish } = this.host;
    switch (this.call) {
      case 'none':
        busy(true);
        audio.play('phone_line');
        this.call = 'dial';
        this.time = 0;
        return;
      case 'dial':
        if (this.time < C.dial) return;
        this.speech.play(CALL);
        this.call = 'talk';
        return;
      case 'talk':
        if (this.speech.busy) return;
        audio.play('phone_cut');
        this.speech.play(CALL_END);
        this.call = 'cut';
        return;
      case 'cut':
        if (this.speech.busy) return;
        this.call = 'none';
        finish('call');
        busy(false);
    }
  }

  private playMarci(who: Figure, dt: number): void {
    const { host, time } = this, { world, audio } = host;
    const arrived = who.walk.path.length === 0;
    switch (this.phase) {
      case 'toDoor':
        if (this.meets(who)) break;
        if (!arrived) break;
        this.next('door');
        host.send({ type: this.front.isOpen ? 'visitor:met' : 'visitor:atDoor' });
        break;
      case 'stare':
        who.lampRaise = 1;
        if (time < C.stare) break;
        this.speech.play(GREETING);
        this.next('greet');
        break;
      case 'greet':
        if (time > C.stare) who.lampRaise = 0;
        if (this.speech.busy) break;
        this.walk('toTable', [...this.rest, ...C.toTable]);
        break;
      case 'toTable':
        // Belépve villanyt gyújt, ha sötét van: különben nem látszana, mit tesz le.
        if (!world.isLit('kitchen') && roomAt(who.walk.x, who.walk.z) === 'kitchen') host.lampOn('kitchen');
        if (arrived) this.next('pour');
        break;
      case 'pour':
        if (time > C.pour.cup && !world.props.tea.visible) {
          world.props.tea.visible = true;
          world.shadowsDirty = true;
          audio.play('cup_down', { at: this.table });
        }
        if (time > C.pour.done) this.walk('toPost', C.toPost);
        break;
      case 'toPost':
        if (!arrived) break;
        this.next('post');
        host.finish('arrival');
        break;
      case 'post':
        if (this.state()?.beat !== 'search' || this.conversation.active) break;
        // Kabát nélkül nem indul el vele: egyszer magától szól, és megvárja.
        if (!this.keepsIn) this.walk('toShed', [...C.toYard, ...C.toShed]);
        else if (!this.told) this.told = this.warn();
        break;
      case 'toShed': if (arrived) this.wait('shed'); break;
      case 'toWell': if (arrived) this.wait('well'); break;
      case 'shed': case 'well': this.search(who, dt); break;
      case 'door':
        // Aki csengetés előtt nyit ajtót, annak sem csenget.
        if (!this.meets(who) && this.front.isOpen && this.state()?.beat === 'alone') host.send({ type: 'visitor:met' });
        break;
      case 'toBye':
        if (this.distance(who) < GABOR.bye.meet && !this.speech.busy) this.goodbye(who); else if (arrived) this.next('byeWait');
        break;
      case 'byeWait': {
        const { eye } = host, indoors = roomAt(eye.x, eye.z) !== OUTSIDE;
        // Danihoz, ha a házban van, bemegy az előszobába.
        if (indoors && roomAt(who.walk.x, who.walk.z) === OUTSIDE) this.walk('toBye', GABOR.toHall);
        else if (!this.speech.busy && (this.distance(who) < GABOR.bye.near || time > GABOR.bye.patience)) this.goodbye(who);
        break;
      }
      case 'bye':
        if (!this.speech.busy) this.walk('leaving', this.wayOut(who));
        break;
      case 'leaving':
        if (time > GABOR.heardAfter && !this.speech.busy) host.send({ type: 'clue:found', id: 'heard' });
        if (arrived) { this.vanish(); return; }
        break;
      case 'garden': case 'away': break;
    }
    const lamp = who.lamp!;
    if (WAITS.includes(this.phase) && lamp.burning) this.smell(who, dt);

    lamp.steady = host.steady();
    who.lookAt = this.phase === 'pour' ? this.table : this.phase.startsWith('to') || this.phase === 'leaving' ? undefined : this.visit > 0 && this.phase !== 'bye' && this.phase !== 'byeWait' ? this.gabor.plow.object.position : host.eye;
    // Csukott ajtó előtt megvárja, amíg kinyílik.
    stepFigure(world, who, host.eye, dt, this.phase === 'toShed' || this.phase === 'toWell');
    this.shutBehind(who);
    world.bootPrints.update(who.walk.x, who.walk.z, who.strides);

    const steps = Math.floor(who.strides);
    if (steps !== this.steps) {
      this.steps = steps;
      audio.play(roomAt(who.walk.x, who.walk.z) === OUTSIDE ? 'npc_snow' : 'npc_wood', { at: who.object.position, rate: C.stepRate });
    }
    audio.moveLoop('carbide_hiss', lamp.object.getWorldPosition(this.flame));
    CAR_LIGHT.walkers.value[0]!.set(who.walk.x, who.walk.z, who.eye.y - who.object.position.y + 0.12, this.gabor.plow.gone ? 0 : 1);
  }

  /** Megvárja a játékost, szól hozzá, és a fáskamrától továbbmegy a kúthoz. Ha a kutat már megnézték, ott marad. */
  private search(who: Figure, dt: number): void {
    const { eye } = this.host, { clues } = this.state()!, { near, patience, beckon, raise } = C.search;
    const distance = Math.hypot(who.walk.x - eye.x, who.walk.z - eye.z), shed = this.phase === 'shed', well = clues.includes('well');
    who.lampRaise = distance > beckon ? raise : 0;
    if (this.conversation.active || !clues.includes(shed ? 'woodshed' : 'well')) return;
    if (!this.commented) {
      this.waited = distance > near ? this.waited + dt : 0;
      if (this.waited > patience) this.commented = true;
      if (distance > near || this.speech.busy) return;
      this.commented = true;
      this.speech.play(!shed ? SEARCH.well : well ? [SEARCH.shed[0], ...SEARCH.well] : SEARCH.shed);
      return;
    }
    if (shed && !well && !this.speech.busy) { who.lampRaise = 0; this.walk('toWell', C.toWell); }
  }

  private wait(at: 'shed' | 'well'): void {
    this.next(at);
    this.commented = false;
    this.waited = 0;
  }

  /** Aki kint elé megy, azt csengetés nélkül, ott helyben szólítja meg. */
  private meets(who: Figure): boolean {
    const { eye } = this.host, { walk } = who;
    if (this.state()?.beat !== 'alone' || roomAt(eye.x, eye.z) !== OUTSIDE || Math.hypot(walk.x - eye.x, walk.z - eye.z) > C.meet) return false;
    this.rest = [...walk.path];
    who.go();
    this.next('stare');
    this.host.send({ type: 'visitor:met' });
    return true;
  }

  /** A hókotró feltűnt: Marci bácsi eloltja a lámpáját, és odamegy elköszönni. */
  private sayGoodbye(dt: number): void {
    const { who, host } = this;
    if (this.visit === 0) this.gabor.arrive();
    this.visit += dt;
    if (!who || !SEARCHING.includes(this.phase)) return;
    const lamp = who.lamp!;
    if (this.visit >= GABOR.lampOut && lamp.burning) {
      lamp.burning = 0;
      host.audio.play('lamp_out', { at: this.flame });
      host.audio.setLoop('carbide_hiss', 0, 0.3);
      who.lampRaise = 0;
    }
    if (this.visit < GABOR.setOff || this.conversation.active || this.speech.busy) return;
    const { x, z } = who.walk;
    this.walk('toBye', roomAt(x, z) === OUTSIDE ? along(GABOR.line, who.walk, GABOR.byeAt) : [...along(C.toYard, who.walk), GABOR.line[GABOR.byeAt]]);
  }

  private goodbye(who: Figure): void {
    who.go();
    this.speech.play(BYE);
    this.next('bye');
  }

  /** A kapun át haza, bárhol is köszönt el. */
  private wayOut(who: Figure): Point[] {
    if (roomAt(who.walk.x, who.walk.z) !== OUTSIDE) return [...[...GABOR.toHall].reverse(), ...GABOR.leave];
    const { line, byeAt } = GABOR, past = Math.hypot(who.walk.x - line[line.length - 1]!.x, who.walk.z - line[line.length - 1]!.z) < Math.hypot(who.walk.x - line[byeAt]!.x, who.walk.z - line[byeAt]!.z);
    return [...along(line, who.walk, past ? byeAt + 1 : byeAt), ...GABOR.leave];
  }

  private distance(who: Figure): number { return Math.hypot(who.walk.x - this.host.eye.x, who.walk.z - this.host.eye.z); }

  /** Eltűnik; a nyomai a hóban maradnak. */
  private vanish(): void {
    const { who, host: { world, audio } } = this;
    this.phase = 'away';
    CAR_LIGHT.walkers.value[0]!.w = 0;
    audio.setLoop('carbide_hiss', 0, 0.5);
    if (!who) return;
    if (world.figures.includes(who)) world.figures.splice(world.figures.indexOf(who), 1);
    who.go();
    who.object.position.y = PARKED;
  }

  /** Aki a búcsú után tölt be, annál Marci bácsi nyomai végigvezetnek az udvaron. */
  private walked({ clues }: Story2State): void {
    if (this.phase !== 'away' || !clues.includes('heard')) return;
    const { bootPrints } = this.host.world, { line, byeAt, leave } = GABOR;
    for (const path of [C.fromGate, C.toYard, [last(C.toYard), ...C.toShed], [last(C.toShed), ...C.toWell], [...line.slice(byeAt + 1).reverse(), ...leave]]) bootPrints.trail(path, CHARACTER.stride);
  }

  /** Bejövet becsukja maga mögött a bejáratot, ha a játékos is bent van. */
  private shutBehind(who: Figure): void {
    if (this.phase !== 'toTable' || who.walk.z > C.shutBehind || !this.front.isOpen || this.host.eye.z > C.shutBehind) return;
    this.front.toggle();
  }

  /** Aki elég ideig áll mellette, megérzi a karbid szagát. */
  private smell(who: Figure, dt: number): void {
    const s = this.state(), { eye } = this.host;
    if (!s || s.clues.includes('carbide')) return;
    if (Math.hypot(who.walk.x - eye.x, who.walk.z - eye.z) > C.smell.distance) { this.near = 0; return; }
    this.near += dt;
    // Más szavába nem vág bele.
    if (this.near >= C.smell.time && !this.speech.busy) this.host.send({ type: 'clue:found', id: 'carbide' });
  }

  private walk(phase: Phase, path: readonly Point[]): void {
    this.who!.go(...path);
    this.next(phase);
  }

  private next(phase: Phase): void { this.phase = phase; this.time = 0; }

  /** A szereplő a szakasznak megfelelő helyre kerül. */
  private arrange(): void {
    const { who, phase } = this, { world, audio } = this.host;
    if (!who) return;
    const on = phase !== 'away', { figures } = world;
    if (on && !figures.includes(who)) figures.push(who);
    if (!on && figures.includes(who)) figures.splice(figures.indexOf(who), 1);
    audio.setLoop('carbide_hiss', on ? 1 : 0, 0.5);
    who.lampRaise = 0;
    who.dim = 1;
    who.object.visible = true;
    who.lamp!.burning = 1;
    who.lamp!.glare = 0;
    CAR_LIGHT.walkers.value[0]!.w = 0;
    world.bootPrints.clear();
    if (!on) { who.object.position.y = PARKED; return; }
    if (phase !== 'toDoor') world.bootPrints.trail(C.fromGate, CHARACTER.stride);
    if (phase === 'toShed' || phase === 'toWell' || phase === 'well') world.bootPrints.trail(C.toYard, CHARACTER.stride);
    if (phase === 'toWell' || phase === 'well') world.bootPrints.trail([last(C.toYard), ...C.toShed], CHARACTER.stride);
    if (phase === 'well') world.bootPrints.trail([last(C.toShed), ...C.toWell], CHARACTER.stride);
    const at = phase === 'toDoor' ? C.fromGate[0] : phase === 'post' ? last(C.toPost) : phase === 'toShed' ? last(C.toYard) : phase === 'toWell' ? last(C.toShed) : phase === 'well' ? last(C.toWell) : C.door;
    who.place(at.x, at.z, phase === 'post' ? Math.PI / 2 : phase === 'toDoor' ? -Math.PI / 2 : Math.PI);
    // Betöltés után onnan folytatja, ahol a keresés tart.
    if (phase === 'toShed') who.go(...C.toShed);
    if (phase === 'toWell') who.go(...C.toWell);
    this.steps = Math.floor(who.strides);
  }
}

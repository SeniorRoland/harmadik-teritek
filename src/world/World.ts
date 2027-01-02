import { type Camera, Group, type Object3D, type PerspectiveCamera, type SpotLight, type Texture, Vector3 } from 'three';
import { ATTIC, BLAZE, CELLAR, CHARACTER, DOOR, HOUSE, LIGHTS, PHYSICS, PROBES, NEAR_ONLY as SMALL } from '../config';
import type { OpeningId } from '../core/assetManifest';
import { CapsuleCollider, resolveAll } from '../player/CapsuleCollider';
import type { MoveInput, PlayerController } from '../player/PlayerController';
import { Attic } from './Attic';
import { atticSolids } from './atticLayout';
import { boxesGeometry } from './boxes';
import { Cellar } from './Cellar';
import { cellarCollision } from './cellarLayout';
import { Decor } from './Decor';
import { decorSolids } from './decor/layout';
import type { Door } from './Door';
import { Fire } from './Fire';
import { arrivalPrints, CoalPrints, createArrivalPrints, createPrintMaterials, WalkPrints } from './Footprints';
import { createFurniture, furnitureBoxes } from './Furniture';
import { House } from './House';
import { Ladder } from './Ladder';
import { Mine } from './mine/Mine';
import { atMine } from './mine/plan';
import { Papers } from './papers';
import { LAMP_ROOMS, Lamps } from './Lamps';
import type { ModelId } from '../core/assetManifest';
import { floorHeight, houseLayout, isInsideHouse, solidWalls, yardLayout } from './layout';
import { prologueSolids } from './PrologueSite';
import { propBoxes } from './propLayout';
import { Props } from './Props';
import { RoomMaterials } from './RoomMaterials';
import { CELLAR_DOOR, HatchCull, seesHatch } from './hatchView';
import { below, inShaft, sunken } from './cellarPlan';
import { aloft, CELLAR_ROOM, isUnderground, LOFT, OUTSIDE, roomAt, TUNNEL_ROOM } from './rooms';
import { Smoke } from './Smoke';
import { Snowfall } from './Snowfall';
import { Steam } from './Steam';
import { Surfaces } from './surfaces';
import { Switches } from './Switches';
import { createYard } from './Yard';

const scratch = new Vector3();
const origin = new Vector3();
const direction = new Vector3();

/** Ezek az ajtók az égő házban nem mozdíthatók: mögöttük tűz van. */
export const BURNT_DOORS: readonly string[] = ['hall-living', 'study'];

/** A bejárható tér: a látvány, az ütközés és az ajtók. Megjelenítő nélkül is fut. */
export class World {
  readonly object = new Group();
  readonly props = new Props();
  readonly surfaces = new Surfaces();
  readonly decor = new Decor(this.surfaces);
  readonly fire = new Fire();
  readonly lamps = new Lamps();
  readonly snowfall = new Snowfall();
  readonly printMaterials = createPrintMaterials();
  /** Igaz, ha megmozdult valami, ami árnyékot vet. A kirajzolás állítja vissza. */
  shadowsDirty = true;
  /** Csak egy szereplő mozdult: elég ezt az egy árnyékot újrarajzolni. A kirajzolás törli. */
  movedShadow: 'fire' | 'lamp' | undefined;
  /** Igaz, ha lámpát kapcsoltak: a fénytérképet és a tükröződéseket is át kell állítani. */
  lampsDirty = true;
  /** Helyiségenként a tükröződés égő és sötét lámpával. */
  probes: ReadonlyMap<string, { on: Texture; off: Texture }> = new Map();
  readonly switches = new Switches();
  /** Élő szereplők és a hókotró: a játékos nem mehet át rajtuk. */
  readonly figures: { readonly walk: { x: number; z: number }; readonly radius?: number }[] = [];
  private readonly lit = new Set<string>(LIGHTS.litAtStart);
  private past = false;
  private readonly smoke = new Smoke();
  private readonly furniture = new RoomMaterials();
  private readonly cabinets = createFurniture(this.surfaces, this.furniture);
  private readonly steam = new Steam();
  /** Dani nyomai. */
  readonly ownPrints = new WalkPrints('dani', this.printMaterials.dani);
  /** A délutáni látogató nyomai a kaputól az ajtóig. */
  readonly arrival = arrivalPrints();
  /** Marci bácsi nyomai: ugyanaz a csizma, mint a délutáni nyomoké. */
  readonly bootPrints = new WalkPrints('marci', this.printMaterials.marci);
  readonly gaborPrints = new WalkPrints('gabor', this.printMaterials.gabor);
  /** Az álarcos szénporos nyomai a házban. */
  readonly coalPrints = new CoalPrints();
  /** A 3. fejezet padlása a födém fölött: csak akkor látszik, ha a játékos fent van, vagy a nyitott feljárón át fellát. */
  readonly attic = new Attic(this.surfaces);
  readonly ladder = new Ladder(this.surfaces);
  /** Papa papírjai a földszinten. */
  readonly papers = new Papers();
  /** A 3. fejezet pincéje és tárója: csak lentről és a nyitott pinceajtón át látszik. */
  readonly cellar = new Cellar(this.surfaces);
  /** A 4. fejezet helyszíne, a háztól távol. A jelenetbe külön kerül, mert ott a ház nem látszik. */
  readonly mine = new Mine(this.surfaces);
  /** A játékos a bányaüzemnél jár: a ház ott sem az ütközésben, sem a képen nincs jelen. */
  away = false;
  /** A játékos a padláson van. */
  inAttic = false;
  /** A játékos a pincelépcsőn, a pincében vagy a táróban van. */
  underground = false;
  private readonly cull = new HatchCull();
  private readonly house: House;
  private readonly yard = createYard(this.surfaces);
  readonly doors: readonly Door[];
  /** Az itteni ütközők. A tömb állandó, a tartalma a helyszínnel változik. */
  readonly colliders: CapsuleCollider[];
  private readonly home: readonly CapsuleCollider[];
  /** Minden, ami nem mozog. */
  readonly solid: CapsuleCollider;
  /** Csak a falak és az üveg: a bútor nem fogja fel a hangot. */
  private readonly walls: CapsuleCollider;
  private readonly front: Door | undefined;
  private readonly cellarDoor: Door;
  /** Betöltés után is igaz, hogy a félbehagyott becsukódás befejeződjön. */
  private wasOutside = true;

  constructor() {
    const house = this.house = new House(this.surfaces);
    this.doors = house.doors;
    this.front = house.doors.find((d) => d.id === 'front');
    this.cellarDoor = house.doors.find((d) => d.id === 'cellar')!;
    this.props.present.add(this.steam.object);
    this.indoors = new Set([house.object, this.props.object, this.switches.object, this.cabinets.object, this.decor.object, this.papers.object, this.ladder.object, this.coalPrints.mesh.object]);
    this.object.add(
      house.object, this.yard.object, this.props.object, this.fire.object, this.lamps.object, this.snowfall.object,
      this.switches.object, this.smoke.object, this.cabinets.object, this.decor.object,
      this.papers.object, this.attic.object, this.ladder.object, this.cellar.object, this.cellar.tunnel,
      createArrivalPrints(this.arrival, this.printMaterials.marci), this.ownPrints.mesh.object, this.bootPrints.mesh.object, this.gaborPrints.mesh.object, this.coalPrints.mesh.object,
    );

    const h = houseLayout(), y = yardLayout();
    const walls = solidWalls();
    this.solid = new CapsuleCollider(cellarCollision(boxesGeometry([
      ...walls, h.partition, h.floor, h.ceiling, ...h.glass, ...y.ground, ...y.barriers, y.plinth, y.step,
      ...propBoxes().filter((p) => p.solid && !p.lying).map((p) => p.box), ...furnitureBoxes().map((f) => f.box), ...decorSolids().map((d) => d.box), ...prologueSolids(), ...atticSolids(),
    ])));
    this.walls = new CapsuleCollider(boxesGeometry([...walls, ...h.glass]));
    this.home = [this.solid, ...house.doors.map((d) => d.collider), this.ladder.collider, ...this.props.chair.colliders];
    this.colliders = [...this.home];
    this.mine.object.visible = false;
    this.furniture.track('hall', ...this.ladder.materials);
    this.syncLamps();
  }

  /** Gábor a bányánál, amíg látszik; és ahonnan a játékos néz, ha a szabadban van. */
  mineFigure: { readonly walk: { x: number; z: number } } | undefined;
  mineView: { x: number; z: number } | undefined;

  /** Ég a ház (5. fejezet): az áram elment, a tárgyai már nem nyomok. */
  burning = false;
  private flames: readonly CapsuleCollider[] = [];

  /** Az égő ház be- és kikapcsolása. A `barriers` az, ahová a lángok nem engednek be; a lépésekkel bővül. */
  setBlaze(barriers: readonly CapsuleCollider[] | undefined): void {
    const on = barriers !== undefined;
    this.flames = barriers ?? [];
    if (!this.away) this.closeGate(false);
    if (on === this.burning) return;
    this.burning = this.attic.burning = on;
    this.showLevels(true, false);
    const bulbs = this.decor.object.getObjectByName('bulbs');
    if (bulbs) bulbs.visible = !on;
    // Éjfélre elállt a hó.
    this.snowfall.object.visible = !on;
    this.steam.object.visible = !on;
    if (on) this.restoreLamps([]); else this.syncLamps();
  }

  /** Az ajtók, amelyek közt a játékos jár. */
  get doorsHere(): readonly Door[] { return this.away ? this.mine.doors : this.doors; }
  get solidHere(): CapsuleCollider { return this.away ? this.mine.solid : this.solid; }

  /** Helyszínváltás a ház és a bányaüzem között. */
  goToMine(on: boolean): void {
    if (this.away === on) return;
    if (on) this.showLevels(true, false);
    this.away = on;
    this.inAttic = this.underground = this.wholeHouse = false;
    this.object.visible = !on;
    this.mine.object.visible = on;
    // A hóesés és Dani nyomai vele mennek.
    (on ? this.mine.object : this.object).add(this.snowfall.object, this.ownPrints.mesh.object);
    this.ownPrints.clear();
    this.mine.shine(on);
    this.closeGate(false);
    this.shadowsDirty = true;
  }

  /** Aki átment a bánya kapuján, mögötte bezárul az út. */
  closeGate(on: boolean): void {
    const here = this.away ? this.mine.colliders : this.home;
    this.colliders.length = 0;
    this.colliders.push(...here);
    if (!this.away) this.colliders.push(...this.flames);
    if (this.away && on) this.colliders.push(this.mine.barrier);
  }

  update(dt: number, player: PlayerController, input: MoveInput, yaw: number): void {
    const time = Math.min(dt, PHYSICS.maxFrameDelta);
    const n = Math.ceil(time / PHYSICS.maxStep);
    for (let i = 0; i < n; i++) {
      for (const d of this.doorsHere) {
        const { angle } = d;
        d.step(time / n, player.position, this.colliders, scratch);
        if (d.angle !== angle) this.shadowsDirty = true;
      }
      player.substep(time / n, input, yaw);
      // Aki a másik szinten van, az nem áll az útban.
      if (!this.away && !player.held && !aloft(player.position.y) && !sunken(player.position.y)) for (const f of this.figures) this.keepAway(player.position, f.walk, f.radius);
    }
    if (this.away && this.mineFigure) this.keepAway(player.position, this.mineFigure.walk);
    if (this.away && this.mine.plow?.rolling) for (const b of this.mine.plow.bodies) this.keepAway(player.position, b.walk, b.radius);
    if (this.away) { this.ownPrints.update(player.position.x, player.position.z, player.strides); return; }
    this.closeFrontBehind(player.position);
    if (this.ladder.update(time) || this.props.chair.update(time)) this.shadowsDirty = true;
    if (this.props.showSmall(Math.hypot(player.position.x - SMALL.x, player.position.z - SMALL.z) < SMALL.distance)) this.shadowsDirty = true;
    const { x, y, z } = player.position;
    this.underground = isUnderground(roomAt(x, z, y));
    if (!this.underground) this.ownPrints.update(x, z, player.strides);
  }

  private keepAway(p: Vector3, from: { x: number; z: number }, radius: number = CHARACTER.radius): void {
    const dx = p.x - from.x, dz = p.z - from.z, distance = Math.hypot(dx, dz);
    if (distance >= radius || distance === 0) return;
    scratch.copy(p);
    p.x += (dx / distance) * (radius - distance);
    p.z += (dz / distance) * (radius - distance);
    if (!resolveAll(this.colliders, p)) p.copy(scratch);
  }

  /** Ami csak látvány: tűz, gőz, hóesés. `reflecting`: a tűz az ablakban is látszik. */
  animate(dt: number, camera: Camera, phone: SpotLight, viewHeight: number, reflecting: boolean, flare = 1): void {
    if (this.away) { this.snowfall.update(dt, camera.position, viewHeight); this.mine.update(dt, this.fire.steady); return; }
    if (this.attic.object.visible) this.attic.animate(dt, camera, phone, viewHeight);
    this.fire.update(dt, reflecting, flare);
    this.steam.update(dt);
    this.smoke.update(dt);
    this.snowfall.update(dt, camera.position, viewHeight);
  }

  /** Képkockánként, a kamera beállítása után: a két szint közül az látszik, amelyiken a szem van, és a nyitott nyíláson át a másik is. */
  viewLevels(camera: PerspectiveCamera): void {
    if (this.away) { this.mine.view(camera.position); return; }
    const { position } = camera, { x, y, z } = position, up = aloft(y) && isInsideHouse(x, z, 0), through = this.ladder.open && (up || !this.burning || y > BLAZE.hatchEye) && seesHatch(camera);
    const shaft = inShaft(x, z), deep = sunken(y) && !shaft;
    // A nyitott pinceajtón csak a kamrából és a konyhából lehet belátni.
    const room = roomAt(x, z, y), facing = room === 'pantry' || room === 'kitchen';
    // A pihenőről még felnézve látszik a nyitott ajtó, a fordulón túl már nem.
    const cellar = shaft || deep || (facing && this.cellarDoor.angle > 0), house = !deep || x < CELLAR.hut.x1 && z < 0;
    // A lejáróból az udvar nem látszik.
    this.showLevels((!up && house) || through, up || through, !up && house && !shaft && !deep, cellar, sunken(y));
    this.attic.air.object.visible = position.y > ATTIC.rise;
    if (up && through) this.cull.update(position, this.fittings);
    else if (house && z < CELLAR.stairs.from - CELLAR.stairs.run) this.cull.update(position, this.fittings, CELLAR_DOOR);
    else this.cull.off();
  }

  /** Igaz, ha a ház minden árnyékvetője látszik: csak ekkor készülhet jó árnyék a benti fényekhez. */
  wholeHouse = true;

  /** Melyik szint látszik. Az udvar a padlásról sosem. A fények maradnak, mert a számukkal minden árnyaló változna. */
  showLevels(house: boolean, attic: boolean, outdoors = true, cellar = false, tunnel = false): void {
    this.attic.object.visible = attic;
    this.cellar.object.visible = cellar;
    this.cellar.tunnel.visible = tunnel;
    // A padlás belseje ugyanott van, ahol a tető alja.
    this.house.roof.visible = !attic;
    this.wholeHouse = house && outdoors;
    if (this.wholeHouse) this.cull.off();
    const { fire, lamps } = this;
    for (const o of this.object.children) {
      if (o.name === 'blaze' || o === this.attic.object || o === this.cellar.object || o === this.cellar.tunnel || o === fire.object || o === lamps.object) continue;
      const on = house && (outdoors || this.indoors.has(o));
      if (!on && !this.hidden.has(o)) { this.hidden.set(o, o.visible); o.visible = false; } else if (on && this.hidden.has(o)) { o.visible = this.hidden.get(o)!; this.hidden.delete(o); }
    }
  }
  private readonly hidden = new Map<Object3D, boolean>();
  private readonly indoors: ReadonlySet<Object3D>;
  /** Ami a padlásról nézve kimaradhat, ha a nyíláson át nem látszik. A falak és az ajtók mindig kellenek: azok fogják meg a fényt. */
  private readonly fittings = (): Object3D[] => {
    const kept = new Set<Object3D>([...this.house.shellMeshes, ...this.doors.map((d) => d.object)]);
    return [this.props.object, this.cabinets.object, this.decor.object, this.papers.object, this.switches.object, ...this.house.object.children.filter((o) => !kept.has(o))];
  };

  /** A betöltött ajtó- vagy ablakmodell minden helyére bekerül. */
  attachOpening(id: OpeningId, model: Object3D): void {
    this.house.attachOpening(id, model);
    this.shadowsDirty = true;
  }

  /** A betöltött modell minden helyére bekerül. A komód anyagát a háló saját szekrényei is megkapják. */
  attachProp(id: ModelId, model: Object3D): void {
    if (id === 'dresser') this.cabinets.paint(model);
    // Ami csak a padláson van, azt a ház nem kapja meg: elvenné a helyéről.
    if (this.attic.attach(id, model)) return;
    this.props.attach(id, model);
  }

  dullGlass(roughness?: number): void { this.house.dullGlass(roughness); }
  fadeFrost(level: number): void { this.house.fadeFrost(level); }
  setFrost(map: Texture): void { this.house.setFrost(map); }

  /** A bekapcsolva hagyott lámpák helyiségei. */
  litLamps(): string[] { return [...this.lit]; }
  isLit(room: string): boolean { return this.lit.has(room); }
  /** Amelyik most látszik is égni: az 1994-es képen az étkezőé mindig. */
  shownLamps(): ReadonlySet<string> { return this.past ? new Set([...this.lit, LIGHTS.lamp.room]) : this.lit; }

  toggleLamp(room: string): void {
    if (!this.lit.delete(room)) this.lit.add(room);
    this.syncLamps();
  }

  restoreLamps(rooms: readonly string[]): void {
    this.lit.clear();
    for (const r of rooms) if (LAMP_ROOMS.includes(r)) this.lit.add(r);
    this.syncLamps();
  }

  /** A tükröződések a mostani lámpák szerint. */
  applyProbes(): void {
    const shown = this.shownLamps();
    for (const [room, { on, off }] of this.probes) this.setEnvironment(room, shown.has(room) ? on : off);
  }

  private syncLamps(): void {
    const shown = this.shownLamps();
    this.lamps.show(shown);
    this.switches.show(shown);
    this.attic.showBelow(shown);
    this.cellar.showBelow(shown.has('pantry'));
    this.lampsDirty = true;
  }

  setHouseLightmap(map: Texture): void { this.house.setLightmap(map); }
  setGroundLightmap(map: Texture): void { this.yard.setLightmap(map); }

  /** A helyiségben lévő tárgyak környezeti tükröződése. */
  setEnvironment(room: string, map: Texture): void {
    if (room === LOFT) { this.attic.setEnvironment(map); return; }
    if (room === TUNNEL_ROOM) { this.cellar.setEnvironment(map, true); return; }
    if (room === CELLAR_ROOM) this.cellar.setEnvironment(map, false);
    this.props.setEnvironment(room, map);
    this.house.setEnvironment(room, map);
    this.switches.setEnvironment(room, map);
    this.lamps.setEnvironment(room, map);
    this.furniture.setEnvironment(room, map);
    this.decor.setEnvironment(room, map);
    this.papers.setEnvironment(room, map);
    const use = (m: { envMap: Texture | null; envMapIntensity: number; needsUpdate: boolean }, intensity: number) => {
      if (!m.envMap) m.needsUpdate = true;
      m.envMap = map;
      m.envMapIntensity = intensity;
    };
    if (room !== OUTSIDE) return;
    for (const m of this.surfaces.outside) use(m, m.lightMap ? PROBES.surfaceIntensity : 1);
    for (const m of Object.values(this.printMaterials)) use(m, 1);
  }

  /** Az 1994-es jelenet be- és kikapcsolása. Csak a látvány változik, az ütközés nem. */
  setPast(on: boolean): void {
    if (this.away) { this.mine.setPast(on); this.shadowsDirty = true; return; }
    this.props.setPast(on);
    if (this.past !== on) {
      this.past = on;
      if (!this.lit.has(LIGHTS.lamp.room)) this.syncLamps();
    }
    this.shadowsDirty = true;
    // A képen csukott ajtó van, akárhogy áll most az igazi.
    this.doors.find((d) => d.id === 'hall-living')?.lookClosed(on);
  }

  openDoors(): string[] { return this.doorsHere.filter((d) => d.isOpen).map((d) => d.id); }

  /** Betöltéskor: a felsorolt ajtók nyitva állnak, és az sem csukva, amelyiknek a helyén a játékos áll. */
  restoreDoors(open: readonly string[], player: Vector3): void {
    for (const d of atMine(player.x) ? this.mine.doors : this.doors) if (!d.locked && (open.includes(d.id) || d.collider.overlaps(player))) { d.setOpen(); this.shadowsDirty = true; }
  }

  /** Fal vagy ajtólap van-e a két pont között, a megadott magasságban. */
  blocked(ax: number, az: number, bx: number, bz: number, height: number): boolean {
    origin.set(ax, height, az);
    direction.set(bx - ax, 0, bz - az);
    const distance = direction.length();
    if (distance === 0) return false;
    direction.divideScalar(distance);
    if (this.walls.raycast(origin, direction, distance) < distance) return true;
    for (const d of this.doors) if (d.collider.raycast(origin, direction, distance) < distance) return true;
    return false;
  }

  /** Látszik-e egyik pontból a másik: falak, bútorok és ajtólapok takarnak. */
  sees(from: Vector3, to: Vector3): boolean {
    direction.copy(to).sub(from);
    const distance = direction.length();
    if (distance === 0) return true;
    direction.divideScalar(distance);
    origin.copy(from);
    // A létra fokai közt át lehet látni.
    for (const c of this.colliders) if (c !== this.ladder.collider && c.raycast(origin, direction, distance) < distance) return false;
    return true;
  }

  /** Végigmehet-e egy szereplő a két pont között: a bútorok, az ajtók, a kerítés és az udvar tárgyai is számítanak. A küszöbön nem kerülget senkit. */
  passable(from: { x: number; z: number }, to: { x: number; z: number }): boolean {
    if ((roomAt(from.x, from.z) === OUTSIDE) !== (roomAt(to.x, to.z) === OUTSIDE)) return false;
    direction.set(to.x - from.x, 0, to.z - from.z);
    const distance = direction.length();
    if (distance === 0) return true;
    direction.divideScalar(distance);
    // A teste két széle mentén is szabad legyen.
    for (const side of [-CHARACTER.radius / 2, CHARACTER.radius / 2]) {
      origin.set(from.x - direction.z * side, floorHeight(from.x, from.z) + CHARACTER.radius, from.z + direction.x * side);
      for (const c of this.colliders) if (c.raycast(origin, direction, distance + CHARACTER.radius) < distance + CHARACTER.radius / 2) return false;
    }
    return true;
  }

  /** A küszöb közelében álló szereplőre nem csukódik rá az ajtó. */
  private inDoorway(p: { x: number; z: number }): boolean { return this.front !== undefined && Math.hypot(p.x - this.front.x, p.z - this.front.z) < DOOR.figureClearance; }

  private closeFrontBehind(p: Vector3): void {
    if (aloft(p.y) || below(p.x, p.z, p.y)) return;
    if (p.x < 0 || p.x > HOUSE.width || p.z < 0 || p.z > HOUSE.depth) this.wasOutside = true;
    else if (this.wasOutside && isInsideHouse(p.x, p.z, DOOR.frontAutoCloseDepth) && !this.figures.some((f) => this.inDoorway(f.walk))) {
      this.wasOutside = false;
      this.front?.close();
    }
  }
}

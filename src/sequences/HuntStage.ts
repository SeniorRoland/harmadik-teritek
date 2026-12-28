import { type BufferGeometry, type Camera, Float32BufferAttribute, MathUtils, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { EVICTION, FALLEN_CHAIR, HIDING, HUNTER, INTRUDER } from '../config';
import { type Figure, loadFigure } from '../world/characters/loadFigure';
import { PhoneLight } from '../world/PhoneLight';
import { boxesGeometry } from '../world/boxes';
import type { ThingId } from '../world/propLayout';
import type { Door } from '../world/Door';
import type { World } from '../world/World';
import { Eviction } from './Eviction';
import { Intruder, type IntruderHost } from './Intruder';

export interface HuntHost extends Omit<IntruderHost, 'phone' | 'hidden' | 'breathHeard' | 'caught' | 'raiseChair'> {
  world: World;
  view: { yaw: number; pitch: number };
  say: (textId: string) => void;
  /** A történetben nyitva hagyja maga mögött a pinceajtót; a próbajelenetben bezárja. */
  leavesOpen: () => boolean;
  /** Visszanyitotta a bejárat zárját, illetve lement a pincébe. */
  unlocked: () => void;
  gone: () => void;
}

const NOTHING: ReadonlySet<ThingId> = new Set(), WARDROBE: ReadonlySet<ThingId> = new Set<ThingId>(['wardrobe']);

/** Az éjszakai látogató: az alak, a telefon fénye, a szekrény és a kidobás. Amíg nem töltötték be, semmit sem csinál. */
export class HuntStage {
  intruder: Intruder | undefined;
  readonly phone = new PhoneLight();
  readonly eviction = new Eviction();
  /** A szekrény belseje, középen a réssel. */
  readonly closet = createCloset();
  private inside = false;
  /** A be- vagy kilépés ideje; a kép közben elsötétül. */
  private step = -1;
  private loading: Promise<Object3D[]> | undefined;
  private arriving = -1;
  private seed = 1;

  constructor(private readonly host: HuntHost) {}

  /** A jelenetbe teendő tárgyak; ismételt hívásra ugyanazok. */
  load(): Promise<Object3D[]> {
    return this.loading ??= loadFigure('masked').then((who: Figure) => {
      const { host, closet } = this;
      closet.material.map = host.world.surfaces.materials.planks.map;
      this.intruder = new Intruder({
        ...host, phone: () => this.phone.lit, hidden: () => this.inside, breathHeard: () => host.say('caption.mask'), caught: () => { this.eviction.start(); }, raiseChair: () => this.raiseChair(),
      }, who);
      return [...this.intruder.objects, this.phone.light, this.phone.light.target, closet];
    });
  }

  get ready(): boolean { return this.intruder !== undefined; }
  get hiding(): boolean { return this.inside; }
  /** Dani nem járhat: bújik, vagy épp kiteszik. */
  get frozen(): boolean { return this.inside || this.step >= 0 || this.eviction.frozen; }
  get dark(): number { return Math.max(this.eviction.black, this.step < 0 ? 0 : 1 - Math.abs(2 * (this.step / HIDING.time) - 1)); }
  /** Az alak jön, vagy itt van. */
  get busy(): boolean { return this.arriving >= 0 || (this.intruder?.present ?? false); }
  get things(): ReadonlySet<ThingId> { return this.ready && !this.frozen ? WARDROBE : NOTHING; }

  /** Kulcs fordul a pinceajtóban, és az alak elindul. */
  begin(seed: number): void {
    this.seed = seed;
    this.arriving = 0;
    this.host.audio.play('lock_turn', { at: INTRUDER.door });
    this.host.say('caption.key');
  }

  /** Mintha itt sem járt volna: fejezetváltáskor és ugráskor. */
  reset(): void {
    this.arriving = this.step = -1;
    this.intruder?.leave();
    this.eviction.cancel();
    this.closet.visible = this.inside = this.host.player.held = false;
  }

  private raiseChair(): void {
    const { world, audio } = this.host, { x, z } = FALLEN_CHAIR.slide[0], put = FALLEN_CHAIR.slide[3];
    world.props.chair.raise();
    audio.play('wardrobe', { at: { x, y: 0.4, z }, rate: 0.8, volume: 0.7 });
    audio.play('cup_down', { at: { x: put.x, y: 0.1, z: put.z }, rate: 0.55, delay: FALLEN_CHAIR.time * 0.95 });
  }

  private get cellarDoor(): Door { return this.host.world.doors.find((d) => d.id === 'cellar')!; }

  /** Be a szekrénybe, vagy ki belőle. */
  toggleHide(): void {
    if (this.step >= 0 || this.eviction.active && this.eviction.frozen) return;
    this.step = 0;
    this.host.audio.play('wardrobe', { at: HIDING.sound });
    this.intruder?.heard('walk', HIDING.inside.x, HIDING.inside.z);
  }

  update(dt: number): void {
    const { host, intruder } = this;
    if (!intruder) return;
    if (this.arriving >= 0) {
      const before = this.arriving, now = this.arriving += dt, { open, enter } = INTRUDER.arrive;
      if (before < open && now >= open) { host.audio.play('cellar_door', { at: INTRUDER.door }); this.cellarDoor.swing(true); }
      if (now >= enter) { this.arriving = -1; intruder.enter(this.seed); }
    }
    if (this.step >= 0) {
      const before = this.step, half = HIDING.time / 2;
      this.step += dt;
      if (before < half && this.step >= half) this.swap();
      if (this.step >= HIDING.time) this.step = -1;
    }
    if (this.inside) {
      this.closet.material.color.set(HIDING.closet.color).multiplyScalar(host.world.isLit('bedroom') ? 1 : HIDING.closet.unlit);
      const { view } = host, turn = Math.atan2(Math.sin(view.yaw - Math.PI), Math.cos(view.yaw - Math.PI));
      view.yaw = Math.PI + MathUtils.clamp(turn, -HIDING.yaw, HIDING.yaw);
      view.pitch = MathUtils.clamp(view.pitch, -HIDING.pitch, HIDING.pitch);
    }
    intruder.update(dt);
    if (intruder.present && intruder.hunter.state === 'gone' && !this.watched(intruder)) {
      intruder.leave();
      if (!host.leavesOpen()) {
        this.cellarDoor.swing(false);
        host.audio.play('cellar_door', { at: INTRUDER.door });
        host.audio.play('lock_turn', { at: INTRUDER.door, delay: INTRUDER.arrive.open });
      }
      host.gone();
    }
    this.eviction.update(dt, host.steady(), (id) => {
      const door = host.world.doors.find((d) => d.id === 'front')!;
      if (id === 'out') {
        const { x, z } = EVICTION.at;
        host.player.teleport(x, z);
        host.view.yaw = host.view.pitch = 0;
        door.bolted = false;
        door.setOpen();
        host.world.shadowsDirty = true;
      }
      if (id === 'slam') { door.close(); door.bolted = true; }
      if (id === 'unlock') { door.bolted = false; host.audio.play('lock_turn', { at: { x: door.x, y: 1, z: door.z } }); host.unlocked(); }
    });
  }

  /** Látja-e a játékos, ahogy eltűnik. A csukott kamraajtó takarja. */
  private watched({ who }: Intruder): boolean {
    const { eye, view, world } = this.host, dx = who.walk.x - eye.x, dz = who.walk.z - eye.z;
    return !world.inAttic && -Math.sin(view.yaw) * dx - Math.cos(view.yaw) * dz > 0 && world.sees(eye, who.eye);
  }

  private swap(): void {
    const { player, view } = this.host;
    this.inside = !this.inside;
    player.held = this.inside;
    this.closet.visible = this.inside;
    const { x, z } = this.inside ? HIDING.inside : HIDING.outside;
    player.teleport(x, z);
    view.yaw = Math.PI;
    view.pitch = 0;
  }

  /** A szekrényben a szem a résnél van; a fej fordulásával kicsit elmozdul. */
  placeCamera(camera: Camera): void {
    if (!this.inside) return;
    const { eye, lean } = HIDING, turn = camera.rotation.y - Math.PI;
    camera.position.set(eye.x - Math.sin(turn) * lean, eye.y, eye.z);
  }

  /** Amíg az alak a házban van, a legkésőbbi távozásáig hátralévő idő; hibakereséshez. */
  get left(): number { return this.intruder?.present ? HUNTER.limit - this.intruder.hunter.time : 0; }
}

/** Zárt doboz a szem körül; csak a két ajtólap közti résen lehet kilátni. Fény nem éri, ezért a lapok saját árnyalatot kapnak. */
export function createCloset(): Mesh<BufferGeometry, MeshBasicMaterial> {
  const { eye, closet: { ahead, gap, half, y0, y1, board: b, behind, color, shade } } = HIDING;
  const x0 = eye.x - half, x1 = eye.x + half, back = eye.z - behind, door = eye.z + ahead, wide = { x0: x0 - b, x1: x1 + b }, deep = { z0: back - b, z1: door + b };
  const geometry = boxesGeometry([
    { ...wide, x1: eye.x - gap / 2, y0: y0 - b, y1: y1 + b, z0: door, z1: door + b }, { ...wide, x0: eye.x + gap / 2, y0: y0 - b, y1: y1 + b, z0: door, z1: door + b },
    { x0: x0 - b, x1: x0, y0, y1, ...deep }, { x0: x1, x1: x1 + b, y0, y1, ...deep },
    { ...wide, y0: y0 - b, y1: y0, ...deep }, { ...wide, y0: y1, y1: y1 + b, ...deep }, { ...wide, y0, y1, z0: back - b, z1: back },
  ]);
  const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal'), uv = geometry.getAttribute('uv'), colors: number[] = [];
  for (let i = 0; i < p.count; i++) {
    // A deszkák állnak.
    uv.setXY(i, uv.getY(i), uv.getX(i));
    const edge = Math.abs(n.getX(i)) > 0.5 && Math.abs(p.getX(i) - eye.x) < gap, k = edge ? shade.edge : Math.abs(n.getZ(i)) > 0.5 ? shade.door : shade.side;
    colors.push(k, k, k);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const closet = new Mesh(geometry, new MeshBasicMaterial({ color, vertexColors: true, fog: false }));
  closet.name = 'closet';
  closet.visible = false;
  return closet;
}

import { BackSide, type BufferGeometry, DoubleSide, FrontSide, Group, type Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, PlaneGeometry, type Texture } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DOOR, DOOR_FRAME, DOORS, FROST, HOUSE, LIGHTMAP, STRUCTURE, WINDOW_MODEL, WINDOWS } from '../config';
import type { OpeningId } from '../core/assetManifest';
import { boxesGeometry } from './boxes';
import { Door } from './Door';
import { createExterior, windowFrames } from './Exterior';
import { frostGeometry, sillSnow } from './frost';
import { houseLayout } from './layout';
import { closedYaw, doorParts, doorRooms, flatten, hasFrontModel, isHandle, isOuterDoor, leafPlane, type Part, split } from './openings';
import { RoomMaterials } from './RoomMaterials';
import { OUTSIDE, roomAt } from './rooms';
import { createShell } from './Shell';
import type { Surfaces } from './surfaces';

/** Falak, padló, mennyezet, ablakok, ajtók és tető. A modellek megérkezéséig egyszerű ajtó- és ablakformák állnak a helyükön. */
const GLASS_ROUGHNESS = 0.05;

/** A pinceajtó mögötti sötét: csak nyitott ajtónál látszik, az ajtólap különben takarja. */
function cellarDark(): Mesh {
  const { x, z, width, height } = DOORS.find((d) => d.id === 'cellar')!, back = z - DOOR.thickness / 2 - STRUCTURE.nicheClearance;
  const dark = new Mesh(new PlaneGeometry(width, height).translate(x, height / 2, back + STRUCTURE.nicheClearance / 2), new MeshBasicMaterial({ color: 0x000000, fog: false }));
  dark.name = 'cellarDark';
  return dark;
}

export class House {
  readonly object = new Group();
  readonly doors: Door[];
  private readonly materials = new RoomMaterials();
  private readonly shell;
  /** A tető és a kémény; a padlás belseje ugyanitt van. */
  readonly roof: Group;
  private windowPlaceholders: Mesh[];
  private paint: MeshStandardMaterial | undefined;
  private readonly ice: Mesh<BufferGeometry, MeshStandardMaterial>[] = [];
  private readonly frost = new MeshStandardMaterial({ color: 0xdfe8f2, roughness: 0.75, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide });
  private readonly glass = new MeshStandardMaterial({ color: 0x223040, roughness: GLASS_ROUGHNESS, transparent: true, opacity: 0.22, depthWrite: false });

  constructor(surfaces: Surfaces) {
    this.object.name = 'house';
    this.shell = createShell(surfaces);
    this.roof = createExterior(surfaces);
    const wood = surfaces.variant('wood'), outdoorWood = surfaces.outdoor('wood');
    this.materials.track('hall', wood);
    this.materials.track('living', this.glass);
    this.windowPlaceholders = [
      new Mesh(boxesGeometry(windowFrames(true)), wood), new Mesh(boxesGeometry(windowFrames(false)), outdoorWood),
      new Mesh(boxesGeometry(houseLayout().glass), this.glass),
    ];
    this.object.add(...this.shell.meshes, ...this.windowPlaceholders, this.roof);
    const snow = surfaces.outdoor('snow');
    for (const w of WINDOWS) {
      const mound = new Mesh(sillSnow(w), snow);
      mound.name = `sill-snow:${w.id}`;
      this.object.add(mound);
    }
    this.doors = DOORS.map((d) => new Door(d, wood, isOuterDoor(d) ? outdoorWood : undefined));
    for (const d of this.doors) this.object.add(d.object);
    this.object.add(cellarDark());
  }

  get shellMeshes(): readonly Object3D[] { return this.shell.meshes; }

  setLightmap(map: Texture): void {
    for (const { material } of this.shell.meshes) {
      material.lightMap = map;
      material.lightMapIntensity = LIGHTMAP.range * Math.PI;
      material.needsUpdate = true;
    }
  }

  setEnvironment(room: string, map: Texture): void { this.materials.setEnvironment(room, map); }

  attachOpening(id: OpeningId, model: Object3D): void {
    if (id === 'window') model.traverse((o) => {
      if (o instanceof Mesh && (o.material as Material).name === 'Burgundy') (o.material as MeshStandardMaterial).color.set(WINDOW_MODEL.curtain);
    });
    // A belső ajtó tokjának egyik léce a modellben fordítva néz, egyoldalas anyaggal átlátszana.
    if (id === 'interiorDoor') model.traverse((o) => { if (o instanceof Mesh) Object.assign(o.material as Material, { side: DoubleSide, shadowSide: BackSide }); });
    if (id === 'window') this.attachWindows(model);
    else for (const door of this.doors) if (hasFrontModel(door.def) === (id === 'frontDoor')) this.attachDoor(door, model);
  }

  private attachDoor(door: Door, model: Object3D): void {
    const { def } = door, { leaf, frame } = hasFrontModel(def) ? this.painted(doorParts(def, model)) : doorParts(def, model), rooms = doorRooms(def);
    // A bejárati ajtó lapja a modellben egyetlen lemez: a két oldala külön anyag, különben kint is az előszoba lámpája világítaná meg.
    const sheet = (p: Part) => hasFrontModel(def) && p.name.includes('DOOR_BASE');
    // A levélnyílás és a kopogtató csak kívül van: az egészük a kinti fényt kapja.
    const outer = (p: Part) => hasFrontModel(def) && !sheet(p) && !isHandle(p);
    door.attach([...this.meshes(leaf.filter((p) => !sheet(p) && !outer(p)), rooms), ...this.meshes(leaf.filter(outer), [OUTSIDE, OUTSIDE]), ...leaf.filter(sheet).flatMap((p) => this.twoSided(p, rooms))]);
    const group = new Group();
    group.name = `frame:${def.id}`;
    group.position.set(def.x, 0, def.z);
    group.rotation.y = closedYaw(def);
    group.add(...this.meshes(frame, rooms, leafPlane(def)));
    this.object.add(group);
  }

  /** A bejárati ajtó fája világosabb festést kap, a vasalatai nem. */
  private painted({ leaf, frame }: { leaf: Part[]; frame: Part[] }): { leaf: Part[]; frame: Part[] } {
    const paint = (p: Part): Part => {
      if (!/DOOR_BASE|lining/.test(p.name)) return p;
      if (!this.paint) {
        this.paint = p.material.clone() as MeshStandardMaterial;
        this.paint.color.setRGB(...DOOR_FRAME.frontTint);
      }
      return { ...p, material: this.paint };
    };
    return { leaf: leaf.map(paint), frame: frame.map(paint) };
  }

  /** A jégvirág képe: amíg nincs betöltve, az üveg tiszta. */
  /** A jégvirág halványítása: 1 = teljes. A záró jelenetben különben az arcot takarná. */
  /** Az üveg érdessége; alapból tükörsima. */
  dullGlass(roughness: number = GLASS_ROUGHNESS): void { this.glass.roughness = roughness; }

  fadeFrost(level: number): void {
    if (this.frost.map) for (const { material } of this.ice) material.opacity = FROST.opacity * level;
  }

  setFrost(map: Texture): void {
    for (const m of [this.frost, ...this.ice.map((i) => i.material)]) {
      m.map = map;
      m.opacity = FROST.opacity;
      m.needsUpdate = true;
    }
  }

  private attachWindows(model: Object3D): void {
    this.object.remove(...this.windowPlaceholders);
    for (const m of this.windowPlaceholders) m.geometry.dispose();
    this.windowPlaceholders = [];
    const raw = flatten(model), frost = frostGeometry(raw.filter((p) => p.material.transparent).map((p) => p.geometry));
    const parts = raw.map((p) => (p.material.transparent ? { ...p, material: this.glass } : p));
    for (const w of WINDOWS) {
      const group = new Group(), room = roomAt(w.x, w.z - HOUSE.outerWall);
      group.name = `window:${w.id}`;
      // A modell eleje (+Z, a függöny felőli oldal) a szobába néz.
      group.rotation.y = Math.PI;
      group.position.set(w.x, w.sill, w.z - HOUSE.outerWall / 2 + WINDOW_MODEL.inset);
      group.add(...this.meshes(parts, [room, OUTSIDE]));
      if (frost) {
        const ice = new Mesh(frost, this.materials.copy(room, this.frost));
        ice.name = 'frost';
        ice.renderOrder = 1;
        group.add(ice);
        this.ice.push(ice);
      }
      this.object.add(group);
    }
  }

  /** Vékony lemez két helyiség között. A lap díszes, kifelé néző oldala a háromszögek eleje. */
  private twoSided({ geometry, material }: Part, [front, back]: readonly [string, string]): Mesh[] {
    const [inside, outside] = front === OUTSIDE ? [back, front] : [front, back];
    return ([[outside, FrontSide], [inside, BackSide]] as const).map(([room, side]) => {
      // Saját példány: a tok ugyanennek az anyagnak a helyiségenkénti másolatát használja, és annak mindkét oldala kell.
      const m = this.materials.copy(room, material.clone());
      m.side = side;
      m.shadowSide = DoubleSide;
      const mesh = new Mesh(geometry, m);
      mesh.name = room === OUTSIDE ? 'leaf:outside' : 'leaf:inside';
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
  }

  /** A `plane` síktól a helyi +Z oldal az első, a −Z oldal a második helyiség fényét kapja. */
  private meshes(parts: readonly Part[], [front, back]: readonly [string, string], plane = 0): Mesh[] {
    const groups = new Map<Material, BufferGeometry[]>();
    const put = (material: Material, geometry: BufferGeometry) => groups.set(material, [...groups.get(material) ?? [], geometry]);
    for (const part of parts) {
      if (part.material === this.glass) { put(this.glass, part.geometry); continue; }
      const [a, b] = split(part, (_x, _y, z) => z >= plane);
      for (const p of a) put(this.materials.copy(front, p.material), p.geometry);
      for (const p of b) put(this.materials.copy(back, p.material), p.geometry);
    }
    // Anyagonként egy háló, hogy kevés rajzolási hívás legyen.
    return [...groups].map(([material, geometries]) => {
      const m = new Mesh(mergeGeometries(geometries), material);
      m.castShadow = m.receiveShadow = material !== this.glass;
      return m;
    });
  }
}

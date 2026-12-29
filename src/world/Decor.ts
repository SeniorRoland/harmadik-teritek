import { DoubleSide, Group, Mesh, MeshStandardMaterial, type Texture } from 'three';
import { DECOR as D, HOUSE, LIGHTS } from '../config';
import { createChristmasTree } from './decor/ChristmasTree';
import { bathBits, bathShelf, boiler, plantCords, radiator } from './decor/bath';
import { Kit, type KitKind } from './decor/Kit';
import { bedroomTops, bench, bookcase, crates, hanging, keyRack, kitchenTable, kitchenTops, mantel, pantryGoods, paprika, phoneShelf, picture, plateRack, runner, smokedMeat } from './decor/pieces';
import { plant } from './decor/plants';
import { RoomMaterials } from './RoomMaterials';
import type { Surfaces } from './surfaces';

const ROOMS = ['living', 'hall', 'kitchen', 'pantry', 'bedroom', 'bath'] as const;
type RoomId = (typeof ROOMS)[number];

/** Berendezés saját geometriából: képek, könyvespolcok, növények, szőttesek, konyhai és kamrai holmik, karácsonyfa. */
export class Decor {
  readonly object = new Group();
  private readonly materials = new RoomMaterials();
  /** Ezeken van a közös kép: képek, szőttesek, faerezet. */
  private readonly painted: MeshStandardMaterial[] = [];
  /** Külön háló, mert a 3. fejezetben levehető a falról. */
  girl!: Mesh;

  constructor(surfaces: Surfaces) {
    this.object.name = 'decor';
    ROOMS.forEach((room, i) => {
      const kit = new Kit(101 + i), loose = new Kit(kit), group = new Group();
      group.name = `decor:${room}`;
      furnish(kit, loose, room);
      const kits = [kit];
      if (room === D.tree.room) {
        const tree = createChristmasTree(surfaces.indoorNeedles);
        this.materials.track(room, surfaces.indoorNeedles);
        group.add(tree.object);
        kits.push(tree.kit);
      }
      const materials = { matte: this.material(0.86), gloss: this.material(0.24), leaf: this.material(0.6) };
      materials.leaf.side = DoubleSide;
      this.painted.push(materials.matte);
      kits.forEach((k, own) => {
        for (const [kind, geometry] of k.merged()) {
          const mesh = new Mesh(geometry, materials[kind satisfies KitKind]);
          mesh.name = own ? 'ornaments' : kind;
          // Csak a valós idejű fényeknél van értelme; máshol a fénytérkép adja az árnyékot.
          mesh.castShadow = room === LIGHTS.lamp.room;
          mesh.receiveShadow = true;
          this.materials.track(room, mesh.material);
          (own ? group.getObjectByName('christmasTree')! : group).add(mesh);
        }
      });
      if (room === 'bedroom') {
        group.add(this.girl = new Mesh(loose.merged()[0]![1], materials.matte));
        this.girl.receiveShadow = true;
      }
      this.object.add(group);
    });
  }

  setEnvironment(room: string, map: Texture): void { this.materials.setEnvironment(room, map); }

  setArt(map: Texture): void {
    for (const m of this.painted) { m.map = map; m.needsUpdate = true; }
  }

  private material(roughness: number): MeshStandardMaterial { return new MeshStandardMaterial({ vertexColors: true, roughness }); }
}

function furnish(k: Kit, loose: Kit, room: RoomId): void {
  const here = <T extends { room: string }>(list: readonly T[]): T[] => list.filter((p) => p.room === room);
  for (const p of here(D.pictures)) picture(p.art === 'girl' ? loose : k, p);
  for (const p of here(D.hangings)) hanging(k, p);
  for (const p of here(D.bookcases)) bookcase(k, p);
  for (const p of here(D.plants)) plant(k, p);
  here(D.plateRacks).forEach((p, i) => plateRack(k, p, i > 0));
  if (room === 'living') mantel(k);
  else if (room === 'hall') { runner(k); phoneShelf(k); }
  else if (room === 'kitchen') { kitchenTable(k); kitchenTops(k); paprika(k); }
  else if (room === 'pantry') { pantryGoods(k); smokedMeat(k); crates(k); keyRack(k); }
  else if (room === 'bath') {
    bathShelf(k); boiler(k); radiator(k); bathBits(k);
    for (const p of here(D.plants)) if ('hanging' in p) plantCords(k, p, HOUSE.ceiling);
  } else { bench(k); bedroomTops(k); }
}

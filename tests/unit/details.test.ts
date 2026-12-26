import { Box3, BoxGeometry, Color, Group, Mesh, MeshStandardMaterial, Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { DOORS, FURNITURE, SWITCHES, WINDOW_MODEL, WINDOWS } from '../../src/config';
import { roofParts } from '../../src/world/Exterior';
import { bakeOccluders, furnitureBoxes } from '../../src/world/Furniture';
import { propBoxes } from '../../src/world/propLayout';
import { roomAt } from '../../src/world/rooms';
import { World } from '../../src/world/World';

describe('háló', () => {
  const own = furnitureBoxes(), props = propBoxes().filter((p) => p.solid);
  it('van benne szekrény, éjjeliszekrény, komód és fotel is', () => {
    expect(own.map((f) => f.id)).toEqual(['wardrobe', 'nightstand']);
    const here = props.filter(({ box: b }) => roomAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) === 'bedroom').map((p) => p.model);
    expect(here).toEqual(expect.arrayContaining(['bed', 'dresser', 'armchair']));
  });
  it('a saját bútorok nem lógnak másba, a falba, az ajtó útjába vagy a kapcsoló elé', () => {
    const door = DOORS.find((d) => d.id === 'hall-bedroom')!, s = SWITCHES.find((x) => x.room === 'bedroom')!;
    for (const { id, box: b } of own) {
      for (const { model, box: o } of props) expect(b.x1 <= o.x0 || o.x1 <= b.x0 || b.z1 <= o.z0 || o.z1 <= b.z0, `${id} – ${model}`).toBe(true);
      expect(b.x0 >= 7.06 && b.x1 <= 11.94 && b.z0 >= 4.06 && b.z1 <= 8.8).toBe(true);
      expect(b.x0).toBeGreaterThan(door.x + door.width + 0.1);
      expect(Math.hypot(b.x0 - s.x, b.z1 - s.z)).toBeGreaterThan(0.6);
    }
  });
  it('a két szekrény a komód anyagát kapja, a képnek csak a kijelölt részeiről', () => {
    const world = new World(), wood = new MeshStandardMaterial({ map: new Texture() });
    const cabinets = world.object.getObjectByName('cabinets') as Mesh<BoxGeometry, MeshStandardMaterial>;
    expect(cabinets.material.map).not.toBe(wood.map);
    world.attachProp('dresser', new Group().add(new Mesh(new BoxGeometry(1, 1, 1), wood)));
    expect(cabinets.material.map).toBe(wood.map);
    const uv = cabinets.geometry.getAttribute('uv'), { size, ...looks } = FURNITURE.atlas;
    expect(uv.count).toBe(cabinets.geometry.getAttribute('position').count);
    for (let i = 0; i < uv.count; i++) {
      const x = uv.getX(i) * size, y = uv.getY(i) * size;
      expect(Object.values(looks).some(([x0, x1, y0, y1]) => x >= x0 - 0.1 && x <= x1 + 0.1 && y >= y0 - 0.1 && y <= y1 + 0.1)).toBe(true);
    }
  });
  it('nem lehet átmenni a szekrényen', () => {
    const { box: b } = own[0]!, world = new World();
    const hit = world.object.position.clone().set((b.x0 + b.x1) / 2, 1, b.z1 + 0.5);
    expect(world.solid.raycast(hit, hit.clone().set(0, 0, -1), 2)).toBeCloseTo(0.5, 2);
  });
  it('a fénytérképen az ágy fölött nem vet árnyékot a támla magasságú doboz', () => {
    const bed = propBoxes().find((p) => p.model === 'bed')!.box;
    const over = bakeOccluders().filter((b) => b.x0 >= bed.x0 - 0.01 && b.x1 <= bed.x1 + 0.01 && b.z0 >= bed.z0 - 0.01 && b.z1 <= bed.z1 + 0.01);
    expect(over.length).toBe(2);
    const mattress = over.find((b) => b.z1 - b.z0 > 1)!, headboard = over.find((b) => b.z1 - b.z0 < 0.2)!;
    expect(mattress.y1).toBeLessThan(0.6);
    expect(headboard.y1).toBeCloseTo(bed.y1);
  });
});

describe('kémény', () => {
  it('téglából van, és a tetején füst száll', () => {
    const world = new World(), top = roofParts().chimney;
    const chimney = world.object.getObjectByName('chimney') as Mesh;
    expect((chimney.material as MeshStandardMaterial).name).toBe('brick');
    const smoke = world.object.getObjectByName('smoke')!;
    expect(smoke.position.y).toBeGreaterThanOrEqual(top.y1);
    expect(smoke.position.x).toBeCloseTo((top.x0 + top.x1) / 2);
    expect(smoke.position.z).toBeCloseTo((top.z0 + top.z1) / 2);
  });
});

describe('deres ablak, függöny', () => {
  const mesh = (name: string, material: MeshStandardMaterial, x0: number, x1: number, y0: number, y1: number, z: number) => {
    const m = new Mesh(new BoxGeometry(x1 - x0, y1 - y0, 0.01).translate((x0 + x1) / 2, (y0 + y1) / 2, z), material);
    m.name = name;
    return m;
  };
  const glass = new MeshStandardMaterial({ transparent: true }), curtain = new MeshStandardMaterial({ name: 'Burgundy', color: 0x880000 });
  const world = new World();
  world.attachOpening('window', new Group().add(
    mesh('g1', glass, -0.9, -0.05, 0.05, 0.65, 0), mesh('g2', glass, 0.05, 0.9, 0.05, 0.65, 0), mesh('c', curtain, -1.2, -0.7, -0.2, 1.5, 0.3),
  ));
  const map = new Texture();
  world.setFrost(map);
  it('minden üvegtáblán külön jégvirág van', () => {
    for (const w of WINDOWS) {
      const frost = world.object.getObjectByName(`window:${w.id}`)!.getObjectByName('frost') as Mesh;
      expect((frost.material as MeshStandardMaterial).map).toBe(map);
      expect(frost.geometry.getAttribute('position').count).toBe(2 * 4);
      const uv = frost.geometry.getAttribute('uv');
      expect(new Set(Array.from({ length: 4 }, (_, i) => `${uv.getX(i)},${uv.getY(i)}`)).size).toBe(4);
    }
  });
  it('a külső párkányon hó ül, az üveg alatt', () => {
    for (const w of WINDOWS) {
      const b = new Box3().setFromObject(world.object.getObjectByName(`sill-snow:${w.id}`)!);
      expect(b.min.y).toBeCloseTo(w.sill, 1);
      expect(b.max.y).toBeLessThan(w.sill + 0.15);
      expect(b.min.z).toBeGreaterThan(w.z - 0.2);
    }
  });
  it('a függöny barna, az eredeti bordó helyett', () => {
    const colors: number[] = [];
    world.object.getObjectByName('window:living')!.traverse((o) => { if (o instanceof Mesh && (o.material as MeshStandardMaterial).name === 'Burgundy') colors.push((o.material as MeshStandardMaterial).color.getHex()); });
    expect(new Set(colors)).toEqual(new Set([new Color(WINDOW_MODEL.curtain).getHex()]));
  });
});

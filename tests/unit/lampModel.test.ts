import { Box3, BufferGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Raycaster, Texture, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { HOUSE, LAMP_MODEL, LIGHTS } from '../../src/config';
import { MODELS } from '../../src/core/assetManifest';
import { lampShades } from '../../src/world/Lamps';
import { World } from '../../src/world/World';

const HANGING = LIGHTS.static.filter((l) => l.room !== 'bath');
const ALL = [LIGHTS.lamp, ...HANGING], ROOMS = ALL.map((l) => l.room);
/** A valódi modell arányai: izzó, kétrétegű ernyő, foglalat, zsinór és rózsa, eltolt középponttal. */
function raw(): Group {
  const metal = new MeshStandardMaterial({ map: new Texture(), emissive: 0xffffff, emissiveMap: new Texture() });
  const at = (g: BufferGeometry, y0: number, y1: number) => new Mesh(g.translate(3, (y0 + y1) / 2, -2), metal);
  const inside = new CylinderGeometry(0.12, 0.32, 0.23, 24, 1, true);
  const n = inside.getAttribute('normal');
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return new Group().add(
    at(new CylinderGeometry(0.066, 0.066, 0.28, 12), 0, 0.28), at(new CylinderGeometry(0.125, 0.333, 0.24, 24, 1, true), 0.049, 0.289),
    at(inside, 0.05, 0.28), at(new CylinderGeometry(0.02, 0.07, 0.3, 12), 0.296, 0.596),
    at(new CylinderGeometry(0.003, 0.003, 0.594, 6), 0.596, 1.19), at(new CylinderGeometry(0.129, 0.12, 0.064, 24), 1.19, 1.254),
  );
}
const meshes = (world: World, room: string): Mesh[] => {
  const out: Mesh[] = [];
  world.object.getObjectByName(`lamp:${room}`)!.traverse((o) => { if (o instanceof Mesh) out.push(o); });
  return out;
};
const named = (world: World, room: string, name: string) => meshes(world, room).find((m) => m.name === name)!;
const material = (m: Mesh) => m.material as MeshStandardMaterial;

describe('lámpamodell', () => {
  it('minden lámpához tartozik egy darab a listában', () => {
    expect(MODELS.lamp.count).toBe(ROOMS.length);
  });
  it('a modell nélkül szürke doboz lóg a helyén, a modell leváltja', () => {
    const world = new World();
    expect(ROOMS.every((r) => named(world, r, 'placeholder'))).toBe(true);
    world.lamps.attach(raw());
    expect(ROOMS.some((r) => named(world, r, 'placeholder'))).toBe(false);
  });
  it.each(ALL)('$room: a mennyezettől lóg, az izzója a fény helyén van, és nem torzul', (l) => {
    const world = new World();
    world.lamps.attach(raw());
    const all = new Box3().setFromObject(world.object.getObjectByName(`lamp:${l.room}`)!, true);
    const bulb = new Box3().setFromObject(named(world, l.room, 'bulb'), true);
    const width = l.room === LIGHTS.lamp.room ? LAMP_MODEL.width : LAMP_MODEL.smallWidth;
    expect(all.max.y).toBeCloseTo(HOUSE.ceiling, 3);
    expect(all.max.x - all.min.x).toBeCloseTo(width, 3);
    expect((all.min.x + all.max.x) / 2).toBeCloseTo(l.x, 3);
    expect((all.min.z + all.max.z) / 2).toBeCloseTo(l.z, 3);
    expect(bulb.min.y).toBeLessThan(l.y);
    expect(bulb.max.y).toBeGreaterThan(l.y);
    expect((bulb.max.y - bulb.min.y) / (bulb.max.x - bulb.min.x)).toBeCloseTo(0.28 / 0.132, 1);
  });
  it('felkapcsolva az izzó és az ernyő belseje világít, a külseje soha; lekapcsolva semmi', () => {
    const world = new World();
    world.lamps.attach(raw());
    const glow = (room: string, name: string) => { const m = material(named(world, room, name)); return m.emissiveIntensity * m.emissive.r; };
    expect(glow('living', 'bulb')).toBeGreaterThan(1);
    expect(glow('living', 'inside')).toBeGreaterThan(0);
    expect(glow('living', 'body')).toBe(0);
    for (const name of ['bulb', 'inside', 'body']) expect(glow('kitchen', name), name).toBe(0);
    world.toggleLamp('kitchen');
    expect(glow('kitchen', 'bulb')).toBeGreaterThan(1);
  });
  it('nem vet árnyékot, mert a fény az ernyőn belül van, de árnyék eshet rá', () => {
    const world = new World();
    world.lamps.attach(raw());
    for (const r of ROOMS) for (const m of meshes(world, r)) expect([m.castShadow, m.receiveShadow]).toEqual([false, true]);
  });
  it('a fénytérképen az ernyő felfelé eltakarja az izzót, lefelé nem', () => {
    const shades = new Mesh(lampShades(), new MeshBasicMaterial({ side: DoubleSide }));
    for (const l of HANGING) for (const [dir, hit] of [[[0, 1, 0], 1], [[1, 0.6, 0], 1], [[0, 0.3, -1], 1], [[0, -1, 0], 0], [[1, -0.5, 0], 0]] as const) {
      const ray = new Raycaster(new Vector3(l.x, l.y, l.z), new Vector3(...dir).normalize(), 0, 0.5);
      expect(ray.intersectObject(shades).length > 0, `${l.room} ${dir}`).toBe(hit === 1);
    }
  });
  it('a saját helyisége tükröződését kapja', () => {
    const world = new World(), map = new Texture();
    world.lamps.attach(raw());
    world.setEnvironment('hall', map);
    expect(material(named(world, 'hall', 'body')).envMap).toBe(map);
    expect(material(named(world, 'kitchen', 'body')).envMap).toBeNull();
  });
});

import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { BATH_MIRROR, LIGHTMAP, LIGHTS, ROOMS } from '../../src/config';
import { PlayerController } from '../../src/player/PlayerController';
import { propBoxes } from '../../src/world/propLayout';
import { World } from '../../src/world/World';

const bath = ROOMS.find((r) => r.id === 'bath')!;
const box = (id: string) => propBoxes().find((p) => p.model === id)!.box;
const lampMaterials = (w: World) => {
  const out: MeshStandardMaterial[] = [];
  w.object.getObjectByName('lamp:bath')!.traverse((o) => { if (o instanceof Mesh) out.push(o.material as MeshStandardMaterial); });
  return out;
};

describe('fürdőszoba', () => {
  it('bejárható, és minden a helyén, a falakon belül van', () => {
    expect(bath.accessible).toBe(true);
    for (const id of ['showerTray', 'showerHead', 'washbasin', 'toilet', 'bathroomMirror']) {
      const b = box(id);
      expect(b.x0 >= bath.x0 + 0.06 && b.x1 <= bath.x1 - 0.2 + 1e-6 && b.z0 >= bath.z0 + 0.2 - 1e-6 && b.z1 <= bath.z1 - 0.06 + 1e-6, id).toBe(true);
    }
  });
  it('a tükör a mosdó fölött, a lámpa a tükör fölött van', () => {
    const basin = box('washbasin'), mirror = box('bathroomMirror'), lamp = LIGHTS.static.find((l) => l.room === 'bath')!;
    expect(mirror.y0).toBeGreaterThan(basin.y1);
    expect(lamp.y).toBeGreaterThan(mirror.y1);
    for (const at of [(mirror.z0 + mirror.z1) / 2, lamp.z]) expect(at).toBeCloseTo((basin.z0 + basin.z1) / 2);
  });
  it('a zuhanyfej a tálca fölött van', () => {
    const tray = box('showerTray');
    const b = box('showerHead');
    expect(b.x0 >= tray.x0 && b.x1 <= tray.x1 + 1e-6 && b.z0 >= tray.z0 && b.z1 <= tray.z1).toBe(true);
    expect(b.y0).toBeGreaterThan(tray.y1);
  });
  it('a zuhanyzóba nem lehet belépni, a tálcára nem lép fel a játékos', () => {
    const world = new World(), player = new PlayerController(world.colliders), tray = box('showerTray');
    player.teleport(10.2, 3.3);
    for (let i = 0; i < 120; i++) world.update(1 / 60, player, { forward: 1, right: 0, fast: true, crouch: false }, -Math.PI / 2);
    expect(player.position.x).toBeLessThan(tray.x0);
    expect(player.position.y).toBeCloseTo(0);
  });
  it('a lámpája kapcsolható, a betöltött modell is világít, és saját fénytérképrétege van', () => {
    const world = new World();
    expect(world.isLit('bath')).toBe(false);
    world.lamps.attachWall(new Group().add(new Mesh(new BoxGeometry(2, 1, 1), new MeshStandardMaterial())));
    expect(lampMaterials(world).every((m) => m.emissiveIntensity === 0)).toBe(true);
    world.toggleLamp('bath');
    expect(lampMaterials(world).some((m) => m.emissiveIntensity > 0)).toBe(true);
    expect(LIGHTMAP.layers.house).toContain('bath');
  });
  it('a fali lámpának csak az izzója világít, ha a modellben külön van', () => {
    const world = new World(), mesh = (name: string) => { const m = new Mesh(new BoxGeometry(2, 1, 1), new MeshStandardMaterial()); m.name = name; return m; };
    world.lamps.attachWall(new Group().add(mesh('body'), mesh('bulb')));
    world.toggleLamp('bath');
    expect(lampMaterials(world).filter((m) => m.emissiveIntensity > 0 && m.emissive.r > 0)).toHaveLength(1);
  });
  it('a tükör vak: a foltos lap a kereten belül van, és nem éles tükör', () => {
    const world = new World(), glass = world.object.getObjectByName('blind-mirror') as Mesh<BoxGeometry, MeshStandardMaterial>;
    const b = box('bathroomMirror');
    expect(glass.position.x > b.x0 && glass.position.x < b.x1).toBe(true);
    expect(BATH_MIRROR.size[0]).toBeLessThan(b.z1 - b.z0);
    expect(glass.material.roughness).toBeGreaterThanOrEqual(0.3);
  });
});

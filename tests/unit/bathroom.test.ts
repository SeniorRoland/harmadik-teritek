import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BATH_MIRROR, BATH_TILES, DECOR, LIGHTMAP, LIGHTS, ROOMS } from '../../src/config';
import { PlayerController } from '../../src/player/PlayerController';
import { bathShelfBoards, decorSolids } from '../../src/world/decor/layout';
import { type Box, houseLayout, roomInterior } from '../../src/world/layout';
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
  it('a zuhanytálcába be lehet állni, a fal mögé, és ki is lehet jönni', () => {
    const world = new World(), player = new PlayerController(world.colliders), tray = box('showerTray');
    player.teleport(10.2, 3.3);
    for (let i = 0; i < 120; i++) world.update(1 / 60, player, { forward: 1, right: 0, fast: true, crouch: false }, -Math.PI / 2);
    expect(player.position.x).toBeGreaterThan(tray.x0 + 0.45);
    expect(player.position.y).toBeCloseTo(tray.y1, 1);
    // A falhoz is oda lehet húzódni: onnan a mosdó felől nem látszik.
    for (let i = 0; i < 60; i++) world.update(1 / 60, player, { forward: 1, right: 0, fast: false, crouch: true }, 0);
    expect(player.position.z).toBeLessThan(tray.z0 + 0.4);
    const eye = new Vector3(10.3, 1.6, 2.4), chest = new Vector3(player.position.x, player.eyeY - 0.3, player.position.z);
    expect(world.sees(eye, chest)).toBe(false);
    for (let i = 0; i < 120; i++) world.update(1 / 60, player, { forward: 1, right: 0, fast: true, crouch: false }, Math.PI / 2);
    expect(player.position.x).toBeLessThan(tray.x0);
  });
  it('a falakon csempe van, fölötte vakolat, más szobában nincs csempe', () => {
    const world = new World(), at = (name: string) => (world.object.getObjectByName(name) as Mesh).geometry.getAttribute('position');
    const tiles = at('shell:wallTiles'), r = roomInterior('bath'), e = 1e-4;
    let top = 0;
    for (let i = 0; i < tiles.count; i++) {
      const [x, y, z] = [tiles.getX(i), tiles.getY(i), tiles.getZ(i)];
      expect(x >= r.x0 - e && x <= r.x1 + e && z >= r.z0 - e && z <= r.z1 + e && y <= BATH_TILES.height + e).toBe(true);
      top = Math.max(top, y);
    }
    expect(top).toBeCloseTo(BATH_TILES.height);
    // A csempézett magasságban nem maradt vakolat a fürdő keleti falán.
    const plaster = at('shell:walls');
    for (let i = 0; i < plaster.count; i += 4) {
      const c = [0, 1, 2, 3].map((k) => [plaster.getX(i + k), plaster.getY(i + k), plaster.getZ(i + k)] as const);
      const flat = c.every(([x]) => Math.abs(x - r.x1) < e), z = c.map((p) => p[2]), y = c.map((p) => p[1]);
      if (flat && Math.min(...z) < r.z1 - e && Math.max(...z) > r.z0 + e) expect(Math.min(...y)).toBeGreaterThanOrEqual(BATH_TILES.height - e);
    }
  });
  it('félmagas fal áll a mosdó és a zuhanyzó között, átmenni nem lehet rajta', () => {
    const p = houseLayout().partition, basin = box('washbasin'), tray = box('showerTray');
    expect(p.z0).toBeGreaterThan(basin.z1);
    expect(p.z1).toBeLessThanOrEqual(tray.z0 + 1e-6);
    expect(p.y1).toBeLessThan(2.2);
    const world = new World(), player = new PlayerController(world.colliders);
    player.teleport(11.1, 2.55);
    for (let i = 0; i < 120; i++) world.update(1 / 60, player, { forward: 1, right: 0, fast: true, crouch: false }, Math.PI);
    expect(player.position.z).toBeLessThan(p.z0);
  });
  it('a berendezés tárgyai nem lógnak egymásba, a tartók a WC és a mosdó mellett vannak', () => {
    const hit = (a: Box, b: Box) => a.x0 < b.x1 - 1e-6 && b.x0 < a.x1 - 1e-6 && a.y0 < b.y1 && b.y0 < a.y1 && a.z0 < b.z1 - 1e-6 && b.z0 < a.z1 - 1e-6;
    const all = [...propBoxes().filter((p) => p.model !== 'toiletPaperRoll' && p.box.x0 > bath.x0 && p.box.z1 < bath.z1).map((p) => ({ id: p.model as string, box: p.box })),
      ...decorSolids().filter((d) => d.box.x0 > bath.x0 && d.box.z1 < bath.z1), { id: 'válaszfal', box: houseLayout().partition as Box }];
    expect(all.length).toBeGreaterThan(12);
    for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) if (!(a.id === 'showerTray' && b.id === 'showerHead')) expect(hit(a.box, b.box), `${a.id} – ${b.id}`).toBe(false);
    expect(Math.abs(box('toiletPaperHolder').x1 - box('toilet').x0)).toBeLessThan(0.4);
    expect(box('towelRack').z0 - box('washbasin').z1).toBeLessThan(0.2);
  });
  it('a WC-papír tekercsek a polcon belül, a deszkák között vannak', () => {
    const shelf = decorSolids().find((d) => d.id === 'bathShelf')!.box, boards = bathShelfBoards();
    for (const { box: b } of propBoxes().filter((p) => p.model === 'toiletPaperRoll')) {
      expect(b.x0 > shelf.x0 && b.x1 < shelf.x1 && b.z0 > shelf.z0 && b.z1 < shelf.z1).toBe(true);
      for (const y of boards) expect(b.y1 < y || b.y0 >= y + DECOR.bathShelf.board).toBe(true);
    }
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

import { BackSide, DoubleSide, FrontSide, Mesh, type MeshStandardMaterial, type Object3D, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CELLAR, GROUND, HOUSE, LIGHTS, PLAYER, TREE, TREES, YARD, YARD_OBJECTS } from '../../src/config';
import { hutRoof } from '../../src/world/cellarPlan';
import { firePosition } from '../../src/world/Fire';
import type { Box } from '../../src/world/layout';
import { yardLayout, yardSolids } from '../../src/world/layout';
import { World } from '../../src/world/World';

const world = new World();
const named = (name: string) => world.object.getObjectByName(name) as Mesh;

/** A valós idejű fények árnyéka: ugyanazok a hálók és oldalak, amelyeket az árnyéktérkép rajzol. */
function shadowReaches(from: Vector3, to: Vector3): boolean {
  const casters: Object3D[] = [];
  world.object.traverse((o) => { if (o instanceof Mesh && o.castShadow && /^(shell|plinth|step)/.test(o.name)) casters.push(o); });
  const direction = to.clone().sub(from), distance = direction.length(), ray = new Raycaster(from, direction.normalize(), 0.05, distance - 0.01);
  return casters.some((o) => {
    const m = (o as Mesh).material as MeshStandardMaterial, side = m.side;
    m.side = m.shadowSide ?? (side === FrontSide ? BackSide : side === BackSide ? FrontSide : DoubleSide);
    const hit = ray.intersectObject(o, false).length > 0;
    m.side = side;
    return hit;
  });
}

describe('a ház nem ereszti át a fényt', () => {
  world.object.updateMatrixWorld(true);
  const { lamp, fire } = LIGHTS, f = firePosition();
  const lights = { lámpa: new Vector3(lamp.x, lamp.y, lamp.z), tűz: new Vector3(f.x, fire.height, f.z) };
  it.each(Object.entries(lights))('a padló és a falak alatt nem jut ki: %s', (_name, light) => {
    const o = HOUSE.outerWall / 2 + GROUND.plinth.out + 0.05;
    for (let d = 0; d < 2.5; d += 0.25) {
      for (let z = 0; z <= HOUSE.depth; z += 0.5) expect(shadowReaches(light, new Vector3(-o - d, GROUND.level, z)), `nyugat ${d} ${z}`).toBe(true);
      for (let x = 0; x <= HOUSE.width; x += 0.5) expect(shadowReaches(light, new Vector3(x, GROUND.level, -o - d)), `észak ${d} ${x}`).toBe(true);
    }
    // Az ablak alatt közvetlenül a falhoz nem ér le a fény.
    for (let x = 0; x <= 5; x += 0.25) expect(shadowReaches(light, new Vector3(x, GROUND.level, HOUSE.depth + o)), `dél ${x}`).toBe(true);
  });
});

describe('nagyapa udvara', () => {
  const inYard = TREES.filter((t) => t.x > YARD.bounds.x0 && t.x < YARD.bounds.x1 && t.z > YARD.bounds.z0 && t.z < YARD.gate.z);
  const solids = yardSolids();
  const onPath = (b: Box) => b.x0 < YARD.gate.x + 1.5 && b.x1 > YARD.gate.x - 1.5 && b.z1 > HOUSE.depth;
  it('több fa áll benne', () => expect(inYard.length).toBeGreaterThanOrEqual(11));
  it('van melléképület, pad és kút, mind útban van a játékosnak, de nem az ösvényen', () => {
    expect(solids.map((s) => s.id)).toEqual(expect.arrayContaining(['shed', 'bench', 'well']));
    for (const s of solids) {
      expect(yardLayout().barriers).toContainEqual(s.box);
      expect(onPath(s.box), s.id).toBe(false);
    }
  });
  it('két akadály közé nem lehet beszorulni', () => {
    const r = TREE.collider, b = YARD.bounds, t = YARD.fenceThickness / 2;
    const all: { id: string; box: Box }[] = [
      ...solids, ...inYard.map((k, i) => ({ id: `fa ${i}`, box: { x0: k.x - r, x1: k.x + r, z0: k.z - r, z1: k.z + r, y0: 0, y1: 1 } })),
      { id: 'ház', box: { x0: -0.25, x1: HOUSE.width + 0.25, z0: -0.25, z1: HOUSE.depth + 0.25, y0: 0, y1: 1 } },
      { id: 'nyugati kerítés', box: { x0: b.x0 - t, x1: b.x0 + t, z0: b.z0, z1: YARD.gate.z, y0: 0, y1: 1 } },
      { id: 'keleti kerítés', box: { x0: b.x1 - t, x1: b.x1 + t, z0: b.z0, z1: YARD.gate.z, y0: 0, y1: 1 } },
      { id: 'déli kerítés', box: { x0: b.x0, x1: b.x1, z0: YARD.gate.z - t, z1: YARD.gate.z + t, y0: 0, y1: 1 } },
      { id: 'északi kerítés', box: { x0: b.x0, x1: b.x1, z0: b.z0 - t, z1: b.z0 + t, y0: 0, y1: 1 } },
    ];
    all.forEach((a, i) => all.slice(i + 1).forEach((c) => {
      const dx = Math.max(a.box.x0 - c.box.x1, c.box.x0 - a.box.x1, 0), dz = Math.max(a.box.z0 - c.box.z1, c.box.z0 - a.box.z1, 0), gap = Math.hypot(dx, dz);
      if (gap > 0.02) expect(gap, `${a.id} – ${c.id}`).toBeGreaterThan(PLAYER.capsuleRadius * 2 + 0.1);
    }));
  });
  it('a kerítésen, a padon és a tetőn hó van', () => {
    for (const name of ['fence-snow', 'yard:snow', 'yard:wood']) expect(named(name), name).toBeInstanceOf(Mesh);
    const top = (name: string) => { const g = named(name).geometry; g.computeBoundingBox(); return g.boundingBox!; };
    expect(top('fence-snow').max.y).toBeGreaterThan(top('fence').max.y);
    expect(top('yard:snow').max.y).toBeGreaterThan(top('yard:wood').max.y);
  });
  it('a kút betonból van, a kereke és a gyűrűje kívülről és belülről is látszik', () => {
    const { x, z, yaw, radius, height } = YARD_OBJECTS.well, bricks = named('yard:brick').geometry;
    // Tégla csak a pincelejárón van, a ház mögött.
    bricks.computeBoundingBox();
    expect(bricks.boundingBox!.max.z).toBeLessThan(0);
    const local = (a: number, b: number, c: number) => new Vector3(a, b, c).applyAxisAngle(new Vector3(0, 1, 0), (yaw * Math.PI) / 180).add(new Vector3(x, GROUND.level, z));
    // Az egyoldalas anyag hátlapját a sugár sem találja el, ahogy a szem sem.
    const sees = (name: string, from: Vector3, to: Vector3) => new Raycaster(from, to.clone().sub(from).normalize(), 0, from.distanceTo(to)).intersectObject(named(name), false).length > 0;
    const hub = [radius + 0.12, height + 0.42] as const;
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) * Math.PI) / 6, at = (r: number) => local(hub[0], hub[1] + r * Math.cos(a), r * Math.sin(a));
      expect(sees('yard:wood', at(0.2), at(0.5)), `kerék belülről ${i}`).toBe(true);
      expect(sees('yard:wood', at(0.5), at(0.2)), `kerék kívülről ${i}`).toBe(true);
      for (const e of [-1, 1]) expect(sees('yard:wood', at(0.34).add(local(e * 0.3, 0, 0).sub(local(0, 0, 0))), at(0.34)), `kerék oldalról ${i} ${e}`).toBe(true);
    }
    const y = height - 0.2;
    expect(sees('yard:plaster', local(0, y, 0), local(0, y, 1))).toBe(true);
    expect(sees('yard:plaster', local(0, y, 1), local(0, y, 0))).toBe(true);
  });
  it('a pincelejáróba nem lóg be hó, a tetején viszont van', () => {
    const { x0, x1, z0, wall } = CELLAR.hut, p = named('yard:snow').geometry.getAttribute('position'), roof: number[] = [];
    for (let i = 0; i < p.count; i++) if (p.getX(i) > x0 + wall + 0.01 && p.getX(i) < x1 - wall - 0.01 && p.getZ(i) > z0 + wall + 0.01 && p.getZ(i) < -0.2) roof.push(p.getY(i) - hutRoof(p.getZ(i)));
    expect(roof.length).toBeGreaterThan(0);
    expect(Math.min(...roof)).toBeGreaterThan(-0.05);
  });
  it('az új tárgyak rajzolása olcsó', () => {
    let triangles = 0;
    for (const name of ['fence-snow', 'yard:snow', 'yard:wood', 'yard:plaster', 'yard:brick']) { const g = named(name).geometry; triangles += (g.index ?? g.getAttribute('position')).count / 3; }
    expect(triangles).toBeLessThan(45_000);
  });
});

import { InstancedMesh, Mesh, type Object3D, ShaderChunk } from 'three';
import { describe, expect, it } from 'vitest';
import { FOG, HOUSE, PLAYER, SNOWFALL, STREET, STREET_LAMPS, TREES, VILLAGE_HOUSES, YARD } from '../../src/config';
import { PlayerController } from '../../src/player/PlayerController';
import '../../src/render/atmosphere';
import { BUDGET } from '../e2e/views';
import { Surfaces } from '../../src/world/surfaces';
import { bareTree, spruce } from '../../src/world/trees';
import { Village } from '../../src/world/Village';
import { World } from '../../src/world/World';

const EAST = -Math.PI / 2;
const input = { forward: 1, right: 0, fast: false, crouch: false };

describe('utca', () => {
  const world = new World(), player = new PlayerController(world.colliders);
  const walkTo = (tx: number, tz: number) => {
    for (let i = 0; i < 60 * 40; i++) {
      const dx = tx - player.position.x, dz = tz - player.position.z;
      if (Math.hypot(dx, dz) < 0.15) return i / 60;
      world.update(1 / 60, player, input, Math.atan2(-dx, -dz));
    }
    throw new Error(`Nem ért ide: ${tx}, ${tz}; itt áll: ${player.position.x}, ${player.position.z}`);
  };
  it('Dani a falu szélén áll, a kapu felé néz, és negyed percnél tovább sétál odáig', () => {
    const { start } = PLAYER;
    expect(start.yawDeg).toBe((EAST * 180) / Math.PI);
    player.teleport(start.x, start.z);
    expect(world.colliders.some((c) => c.overlaps(player.position))).toBe(false);
    expect(walkTo(YARD.gate.x, start.z)).toBeGreaterThan(15);
    walkTo(YARD.gate.x, YARD.gate.z - 4);
  });
  it('az úttestre a túrás nyílásán át le lehet lépni, az utcát elhagyni nem', () => {
    const gap = STREET.ridgeGaps[0]!;
    player.teleport(gap, PLAYER.start.z);
    walkTo(gap, (STREET.road.z0 + STREET.road.z1) / 2);
    const y = player.position.clone();
    for (let a = 0; a < 8; a++) {
      player.position.copy(y);
      for (let i = 0; i < 60 * 25; i++) world.update(1 / 60, player, { ...input, fast: true }, (a * Math.PI) / 4 + 0.2);
      const { x, z } = player.position;
      expect(x, `irány ${a}`).toBeGreaterThan(STREET.walk.x0);
      expect(x, `irány ${a}`).toBeLessThan(STREET.walk.x1);
      expect(z, `irány ${a}`).toBeLessThan(STREET.road.z1 + 1);
    }
  }, 60_000);
});

describe('falu', () => {
  const village = new Village(new Surfaces());
  it('mindkét oldalon állnak házak, égő és sötét ablakokkal, füstölő kéménnyel', () => {
    expect(VILLAGE_HOUSES.filter((h) => h.side === 'north').length).toBeGreaterThanOrEqual(3);
    expect(VILLAGE_HOUSES.filter((h) => h.side === 'south').length).toBeGreaterThanOrEqual(4);
    const lit = VILLAGE_HOUSES.flatMap((h) => [...h.lit]);
    expect(lit).toContain(true);
    expect(lit).toContain(false);
    let smokes = 0;
    village.object.traverse((o) => { if (o.name === 'smoke') smokes++; });
    expect(smokes).toBe(VILLAGE_HOUSES.filter((h) => h.smoke).length);
    expect(smokes).toBeGreaterThanOrEqual(3);
  });
  it('a lámpák a járda mentén állnak, és nem a kapu előtt', () => {
    for (const l of STREET_LAMPS) expect(Math.abs(l.x - YARD.gate.x)).toBeGreaterThan(YARD.gateWidth);
  });
  it('semmi nem lóg be a nagyapa házába, és egy fa sem áll az ösvényen', () => {
    for (const t of TREES) {
      const inHouse = t.x > -1 && t.x < HOUSE.width + 1 && t.z > -1 && t.z < HOUSE.depth + 1;
      const onPath = Math.abs(t.x - YARD.gate.x) < 1.5 && t.z > 0 && t.z < 40;
      expect(inHouse || onPath, `${t.x}, ${t.z}`).toBe(false);
    }
  });
  it('a fák részletesek, és ugyanabból a magból ugyanolyanok', () => {
    const a = bareTree(1), b = bareTree(1), c = bareTree(2);
    expect(a.index!.count / 3).toBeGreaterThan(5000);
    expect(Array.from(a.getAttribute('position').array.slice(0, 300))).toEqual(Array.from(b.getAttribute('position').array.slice(0, 300)));
    expect(a.getAttribute('position').array[200]).not.toBe(c.getAttribute('position').array[200]);
    expect(spruce(1).index!.count / 3).toBeGreaterThan(2000);
    for (const g of [a, spruce(1)]) for (const v of g.getAttribute('position').array) expect(Number.isFinite(v)).toBe(true);
  });
  it('a ház mögötti fák bentről nem rajzolódnak ki, kintről igen', () => {
    const hidden = () => { const names: string[] = []; village.object.traverse((o) => { if (!o.visible) names.push(o.name); }); return names; };
    village.update(0, true);
    expect(hidden()).toEqual(['backyard']);
    const back = village.object.getObjectByName('backyard')!;
    let count = 0;
    back.traverse((o) => { if (o instanceof InstancedMesh && o.name === 'mounds') count += o.count; });
    expect(count).toBe(TREES.filter((t) => t.z < HOUSE.depth).length);
    village.update(0, false);
    expect(hidden()).toEqual([]);
  });
  it('a kerete belefér: kevés hívás, legfeljebb a háromszögkeret fele', () => {
    let calls = 0, triangles = 0;
    village.object.traverse((o: Object3D) => {
      if (!(o instanceof Mesh)) return;
      calls++;
      const g = o.geometry;
      triangles += ((g.index?.count ?? g.getAttribute('position').count) / 3) * (o instanceof InstancedMesh ? o.count : 1);
    });
    expect(calls).toBeLessThan(60);
    expect(triangles).toBeLessThan(BUDGET.triangles / 2);
  });
});

describe('levegő', () => {
  it('a köd minden anyagban a házon belüli és kívüli szakaszt külön számolja', () => {
    expect(ShaderChunk.fog_fragment).toContain('atmosphere(');
    expect(ShaderChunk.fog_vertex).toContain('vFogView');
  });
  it('a kapuból a ház még látszik, az utca vége elvész a ködben', () => {
    expect(Math.exp(-FOG.density * (YARD.gate.z - HOUSE.depth))).toBeGreaterThan(0.45);
    expect(Math.exp(-FOG.density * 80)).toBeLessThan(0.15);
  });
  it('erős a hóesés', () => { expect(SNOWFALL.count).toBeGreaterThanOrEqual(12000); });
});

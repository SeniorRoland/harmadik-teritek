import { Box3, BoxGeometry, Mesh, MeshStandardMaterial, type Object3D, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { ATTIC as A, HOUSE, INTERACT, LADDER, LOCK, PLAYER, ROOMS } from '../../src/config';
import { Interactor } from '../../src/interact/Interactor';
import { Attic } from '../../src/world/Attic';
import { atticSolids, atticTargets, boxStand, headroom, ladderTargets, LOFT_MODELS, lockBox, loftModelBox, roofAt } from '../../src/world/atticLayout';
import { LOFT, roomAt } from '../../src/world/rooms';
import { Surfaces } from '../../src/world/surfaces';
import { World } from '../../src/world/World';

const r = PLAYER.capsuleRadius;
/** Szabad-e a hely a test vastagságával. */
const free = (x: number, z: number, wide = r) => atticSolids().filter((b) => b.y1 > A.rise + 0.05).every((b) => x + wide <= b.x0 || x - wide >= b.x1 || z + wide <= b.z0 || z - wide >= b.z1);

describe('padlás: hely és járás', () => {
  it('a ház fölötti teljes alaprajz a padláshoz tartozik, a ház maga nem', () => {
    for (const [x, z] of [[0.5, 4.5], [11.5, 4.5], [6, 2.5]] as const) {
      expect(roomAt(x, z, A.rise)).toBe(LOFT);
      expect(roomAt(x, z)).not.toBe(LOFT);
    }
  });
  it('a feljárótól a dobozig szabad az út, és a felmászó szabad helyen áll', () => {
    expect(free(LADDER.top.x, LADDER.top.z)).toBe(true);
    const points = A.path.slice(1);
    for (let i = 0; i + 1 < points.length; i++) for (let t = 0; t <= 1; t += 0.05) {
      const [x0, z0] = points[i]!, [x1, z1] = points[i + 1]!, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      expect(free(x, z), `${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(true);
    }
  });
  it('minden megnézhető tárgy elérhető szabad helyről', () => {
    for (const { thing, box: b } of atticTargets()) {
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, spots: number[] = [];
      for (let x = 0.4; x < HOUSE.width - 0.3; x += 0.1) for (let z = 2.2; z < 6.9; z += 0.1) if (free(x, z)) spots.push(Math.hypot(x - cx, z - cz, A.rise + headroom(x, z, A.rise) - (b.y0 + b.y1) / 2));
      expect(Math.min(...spots), thing).toBeLessThan(INTERACT.range);
    }
  });
  it('a letöltött modellek a tető alatt férnek el, és nem állnak egymásban', () => {
    const boxes = LOFT_MODELS.map((id) => ({ id, box: loftModelBox(id) })), others = atticSolids().map((b) => ({ ...b, y0: b.y0 - A.rise, y1: b.y1 - A.rise })).filter((b) => b.y1 > 0.05);
    for (const { id, box: b } of boxes) {
      expect(b.y1, id).toBeLessThan(Math.min(roofAt(b.z0), roofAt(b.z1)) - A.rafter.depth);
      expect(b.x1, id).toBeLessThanOrEqual(HOUSE.width);
      if (!A.models[id].solid) continue;
      const hits = others.filter((o) => o.x0 < b.x1 - 0.06 && o.x1 > b.x0 + 0.06 && o.z0 < b.z1 - 0.06 && o.z1 > b.z0 + 0.06 && o.y0 < b.y1);
      expect(hits.length, `${id}: ${JSON.stringify(hits)}`).toBe(1); // csak önmaga
    }
  });
  it('a szem mindenhol a tető alatt marad, a gerinc alatt teljes magasságban', () => {
    expect(headroom(6, HOUSE.depth / 2, A.rise)).toBeCloseTo(PLAYER.eyeHeight);
    expect(headroom(6, 4, 0)).toBe(Infinity);
    for (let z = HOUSE.depth / 2 - A.limit; z <= HOUSE.depth / 2 + A.limit; z += 0.05) expect(headroom(6, z, A.rise), String(z)).toBeLessThan(roofAt(z));
  });
  it('a doboz a ládán áll, a feljáró pedig az előszoba fölött nyílik', () => {
    expect(lockBox.y0).toBeCloseTo(boxStand.y1);
    const hall = ROOMS.find((q) => q.id === 'hall')!;
    for (const { box: b } of ladderTargets()) { expect(b.x0).toBeGreaterThan(hall.x0); expect(b.x1).toBeLessThan(hall.x1); expect(b.z0).toBeGreaterThan(hall.z0); expect(b.z1).toBeLessThan(hall.z1); }
  });
});

describe('a padlás holmija', () => {
  const attic = new Attic(new Surfaces()), p = new Vector3();
  const meshes = () => { const out: Mesh[] = []; attic.object.traverse((o) => { if (o instanceof Mesh && /^attic:(timber|planks|linen|iron|card|leather|rug|gloss|webs)$/.test(o.name)) out.push(o); }); return out; };
  it('minden tárgy és pókháló a tető alatt, a falakon belül marad', () => {
    expect(meshes().length).toBeGreaterThan(6);
    for (const m of meshes()) {
      const position = m.geometry.getAttribute('position');
      let worst = 0;
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i);
        worst = Math.max(worst, p.y - roofAt(p.z), -p.x, p.x - HOUSE.width);
      }
      expect(worst, m.name).toBeLessThan(0.12);
    }
  });
  it('a tárgyak méterben mért, ismétlődő textúrát kapnak, sima szín csak az üvegen és a zománcon van', () => {
    for (const m of meshes()) expect(m.geometry.getAttribute('uv').count, m.name).toBe(m.geometry.getAttribute('position').count);
    const colorless = meshes().filter((m) => (m.material as MeshStandardMaterial).name === '').map((m) => m.name);
    expect(colorless.sort()).toEqual(['attic:gloss', 'attic:webs']);
  });
});

it('a betöltött padlásmodell a szürke doboza helyére kerül, és ott is marad', () => {
  const world = new World(), model = new Mesh(new BoxGeometry(2, 3, 1), new MeshStandardMaterial());
  expect(world.attic.placeholders()).toEqual(LOFT_MODELS);
  world.attachProp('gramophone', model);
  expect(world.attic.placeholders()).not.toContain('gramophone');
  expect(world.attic.object.getObjectByName('prop:gramophone')).toBeUndefined();
  let root: Object3D = model;
  while (root.parent && root.parent !== world.attic.object) root = root.parent;
  expect(root.name).toBe('attic:gramophone');
  const size = new Box3().setFromObject(root).getSize(new Vector3()), box = loftModelBox('gramophone');
  expect(size.x).toBeCloseTo(box.x1 - box.x0);
  expect(size.y).toBeCloseTo(box.y1 - box.y0);
});

describe('a számzáras lakat', () => {
  const { box } = new Attic(new Surfaces()), digits = [8, 8, 0, 3, 1, 9];
  const lid = () => box.object.children.find((o) => o.getObjectByName('label'))!.rotation.x, lock = () => box.object.getObjectByName('dial:0')!.parent!.position.y;
  it('nyitáskor előbb a lakat esik le, csak aztán emelkedik a fedél', () => {
    box.set(digits, false);
    const high = lock();
    box.update(LOCK.fall, digits, -1, true);
    expect(lock()).toBeLessThan(high - 0.04);
    expect(lock()).toBeGreaterThan(LOCK.dial.radius);
    expect(lid()).toBe(0);
    box.update(LOCK.lift, digits, -1, true);
    expect(lid()).toBeCloseTo((LOCK.lid.open * Math.PI) / 180);
    expect(LOCK.fall + LOCK.lift).toBeLessThan(LOCK.opened);
  });
  it('mentésből nyitva is, zárva is rögtön a helyén van', () => {
    box.set(digits, true);
    expect(lid()).toBeGreaterThan(1.5);
    box.set(digits, false);
    expect(lid()).toBe(0);
    expect(lock()).toBe(LOCK.dial.y);
  });
});

describe('a doboz tárcsái', () => {
  let attic: Attic;
  beforeAll(() => { attic = new Attic(new Surfaces()); });
  it('minden számjegy ugyanabba az irányba fordul, és a kép mind a tízet tartalmazza', () => {
    const dial = attic.object.getObjectByName('dial:0') as Mesh, position = dial.geometry.getAttribute('position'), uv = dial.geometry.getAttribute('uv'), normal = dial.geometry.getAttribute('normal'), p = new Vector3();
    const facing: number[] = [];
    for (let digit = 0; digit < 10; digit++) {
      attic.box.set(Array(6).fill(digit) as number[], false);
      dial.updateMatrix();
      const middle: number[] = [];
      for (let i = 0; i < position.count; i++) if (Math.abs(normal.getX(i)) < 0.5) {
        const v = ((uv.getY(i) % 1) + 1) % 1;
        if (Math.abs(v - (digit + 0.5) / 10) > 0.012) continue;
        p.fromBufferAttribute(position, i).applyQuaternion(dial.quaternion);
        middle.push(Math.atan2(p.y, -p.z));
      }
      expect(middle.length, String(digit)).toBeGreaterThan(0);
      facing.push(middle.reduce((a, b) => a + b, 0) / middle.length);
    }
    for (const a of facing) expect(a).toBeCloseTo(facing[0]!, 1);
  });
});

it('a lehúzott létra és a konyhaajtó közé állva is az ajtó nyílik, nem a létra', () => {
  const world = new World(), interactor = new Interactor(world), free = LADDER.solid.z0 - PLAYER.capsuleRadius;
  for (let z = 4.35; z <= free; z += 0.05) for (const x of [5.8, 6, 6.2]) {
    const target = interactor.pick({ x, y: 1.62, z }, 0, -0.2, [], { things: new Set(['climb'] as const), person: undefined, prints: undefined });
    expect(target?.door?.id, `${x}; ${z.toFixed(2)}`).toBe('hall-kitchen');
  }
  expect(interactor.pick({ x: 6, y: 1.62, z: 6.75 }, 0, 0.4, [], { things: new Set(['climb'] as const), person: undefined, prints: undefined })?.thing).toBe('climb');
});

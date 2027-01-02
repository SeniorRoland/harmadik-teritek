import { Mesh, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { ATTIC as A, BLAZE, CHAPTER5, HOUSE, INTERACT, LADDER, PLAYER } from '../../src/config';
import { Interactor } from '../../src/interact/Interactor';
import { choking, smokeBase } from '../../src/story/chapter5/smoke';
import { RESCUED, type Rescued } from '../../src/story/chapter5/types';
import { Attic } from '../../src/world/Attic';
import { atticSolids, atticTargets, headroom } from '../../src/world/atticLayout';
import { loftSmoke } from '../../src/world/Blaze';
import { Collapse, holeBox } from '../../src/world/Collapse';
import type { Box } from '../../src/world/layout';
import { Surfaces } from '../../src/world/surfaces';
import { World } from '../../src/world/World';

const r = PLAYER.capsuleRadius, TARGET = { diary: 'chairDiary', envelope: 'envelope', album: 'album' } as const;
const solid = [...atticSolids(), ...BLAZE.barriers.loft].filter((b) => b.y1 > A.rise + 0.05);
const clear = (x: number, z: number, boxes: readonly Box[]) => boxes.every((b) => x + r <= b.x0 || x - r >= b.x1 || z + r <= b.z0 || z - r >= b.z1);
const others = (id: Rescued) => RESCUED.filter((o) => o !== id).map(holeBox);
/** Ahonnan a tárgy felvehető: szabad hely, kartávolságon belül, és semmi nem takarja. */
function spots(id: Rescued, interactor: Interactor): [number, number][] {
  const { box: b } = atticTargets().find((t) => t.thing === TARGET[id])!, out: [number, number][] = [];
  for (let i = 1; i < HOUSE.width * 10; i++) for (let j = 20; j < 72; j++) {
    const x = i / 10, z = j / 10, eye = A.rise + headroom(x, z, A.rise);
    const far = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - eye, 0, eye - b.y1), Math.max(b.z0 - z, 0, z - b.z1));
    if (far > INTERACT.range || !clear(x, z, solid)) continue;
    const dx = (b.x0 + b.x1) / 2 - x, dy = (b.y0 + b.y1) / 2 - eye, dz = (b.z0 + b.z1) / 2 - z;
    if (interactor.pick({ x, y: eye, z }, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)), [], { things: new Set([TARGET[id]]), person: undefined, prints: undefined })?.thing) out.push([x, z]);
  }
  return out;
}

/** A feljáró tetejéről gyalog elérhető helyek, tíz centis rácson. */
function reached(walls: readonly Box[]): Set<string> {
  const seen = new Set<string>(), queue: [number, number][] = [[Math.round(LADDER.top.x * 10), Math.round(LADDER.top.z * 10)]];
  while (queue.length) {
    const [i, j] = queue.pop()!, key = `${i};${j}`;
    if (seen.has(key) || i < 0 || j < 0 || i > 120 || j > 90 || !clear(i / 10, j / 10, walls)) continue;
    seen.add(key);
    queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return seen;
}

describe('a beszakadó födém', () => {
  it('bármelyik tárgy felvehető, és onnan szabad az út a feljáróig', () => {
    const interactor = new Interactor(new World());
    for (const id of RESCUED) {
      const at = ([x, z]: [number, number]) => `${Math.round(x * 10)};${Math.round(z * 10)}`, before = reached(solid), after = reached([...solid, ...others(id)]), from = spots(id, interactor).filter((p) => before.has(at(p)));
      expect(from.length, id).toBeGreaterThan(3);
      for (const p of from) expect(after.has(at(p)), `${id}: ${p.join(', ')}`).toBe(true);
    }
  });
  it('a füst a beszakadás után lejjebb ereszkedik: guggolva lélegzik, állva nem', () => {
    const base = smokeBase('down', 'attic')!;
    expect(loftSmoke(0)).toBe(smokeBase('attic', 'attic'));
    expect(loftSmoke(1)).toBe(base);
    expect(choking({ eye: PLAYER.crouchEyeHeight, base })).toBe(false);
    expect(choking({ eye: PLAYER.eyeHeight, base })).toBe(true);
  });
  it('a két ott hagyott tárgy a bútorával együtt lezuhan, a kimentett helye marad, és utána minden visszaáll', () => {
    const attic = new Attic(new Surfaces()), count = (o: Object3D) => { let n = 0; o.traverse((m) => { if (m instanceof Mesh) n += (m.geometry.index ?? m.geometry.getAttribute('position')).count; }); return n; };
    const before = count(attic.object), children = attic.object.children.length, at = attic.album.position.clone(), c = new Collapse(attic, { time: { value: 0 }, brightness: { value: 1 } });
    const { tilt, fall, lost, settle } = CHAPTER5.collapse;
    c.start('envelope');
    expect(c.fallen).toEqual(['diary', 'album']);
    expect(attic.fallen.value).toEqual([0, 0, 0]);
    const pieces = c.fallen.map((id) => attic.object.getObjectByName(`fallen:${id}`)!);
    for (const p of pieces) expect(count(p), p.name).toBeGreaterThan(900);
    expect(attic.album.parent).toBe(pieces[1]);
    expect(attic.box.object.parent).toBe(attic.object);
    c.update(tilt + 0.5);
    expect(attic.fallen.value).toEqual([1, 0, 1]);
    for (const p of pieces) { expect(p.visible).toBe(true); expect(Math.abs(p.rotation.z)).toBeGreaterThan(0.01); }
    c.update(fall - tilt + settle);
    for (const p of pieces) expect(p.visible).toBe(false);
    expect(c.open).toBeGreaterThan(0.5);
    c.update(lost);
    expect(c.open).toBe(1);
    c.dispose();
    expect(attic.fallen.value).toEqual([0, 0, 0]);
    expect(attic.object.children).toHaveLength(children);
    expect(attic.album.position.distanceTo(at)).toBeLessThan(1e-9);
    expect(count(attic.object)).toBe(before);
  });
  it('mentésből rögtön a végállapot látszik', () => {
    const attic = new Attic(new Surfaces()), c = new Collapse(attic, { time: { value: 0 }, brightness: { value: 1 } });
    c.start('album', true);
    expect(c.open).toBe(1);
    expect(c.barriers).toHaveLength(2);
    expect(attic.object.getObjectByName('fallen:diary')!.visible).toBe(false);
    c.start('diary');
    expect(c.fallen).toEqual(['diary', 'envelope']);
  });
});

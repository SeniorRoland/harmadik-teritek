import { InstancedMesh, Mesh, MeshStandardMaterial, Texture, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ART, ART_SIZE, DECOR, DOORS, HOUSE, LIGHTS, PLAYER, ROOMS, SWITCHES, WINDOWS } from '../../src/config';
import { artUv } from '../../src/world/decor/Kit';
import { againstWall, decorSolids } from '../../src/world/decor/layout';
import { furnitureBoxes } from '../../src/world/Furniture';
import type { Box } from '../../src/world/layout';
import { propBoxes } from '../../src/world/propLayout';
import { roomAt } from '../../src/world/rooms';
import { World } from '../../src/world/World';

const overlap = (a: Box, b: Box, gap = 0) => a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.y0 < b.y1 && b.y0 < a.y1 && a.z0 < b.z1 + gap && b.z0 < a.z1 + gap;
const world = new World();
/** A falon lévő tárgyak helye a falon: képek és szőttesek, kerettel. */
const hung = [...DECOR.pictures.map((p) => ({ ...p, edge: DECOR.frame.width + DECOR.frame.mat })), ...DECOR.hangings.map((h) => ({ ...h, edge: 0 }))]
  .map((p) => ({ id: `${p.room}:${p.art}`, room: p.room, box: againstWall({ ...p, w: p.w + 2 * p.edge, h: p.h + 2 * p.edge, d: 0.03 }, p.y - p.h / 2 - p.edge) }));

describe('berendezés', () => {
  it('a nehéz tárgyak a szobájukban állnak, és nem lógnak egymásba vagy a bútorokba', () => {
    const others = [...propBoxes().filter((p) => p.solid).map((p) => ({ id: p.model as string, box: p.box })), ...furnitureBoxes()];
    const all = [...decorSolids(), ...others], mine = decorSolids().length;
    for (let i = 0; i < mine; i++) for (let j = i + 1; j < all.length; j++) expect(overlap(all[i]!.box, all[j]!.box), `${all[i]!.id} – ${all[j]!.id}`).toBe(false);
    for (const { box: b } of decorSolids()) expect(roomAt(b.x0 + 0.01, b.z0 + 0.01)).toBe(roomAt(b.x1 - 0.01, b.z1 - 0.01));
  });
  it('az ajtók nyitva sem érnek hozzájuk, és mindegyik elé oda lehet állni', () => {
    for (const d of DOORS) {
      const along = d.hinge === 'min' ? 1 : -1, r = d.width;
      // A lap által súrolt negyedkör, a zsanértól.
      const hx = d.wall === 'x' ? d.x - (along * d.width) / 2 : d.x, hz = d.wall === 'z' ? d.z - (along * d.width) / 2 : d.z;
      for (const { id, box: b } of decorSolids()) {
        if (d.state !== 'locked') for (let k = 0; k <= 18; k++) for (let t = 0.1; t <= 1; t += 0.1) {
          const a = (k / 18) * Math.PI / 2, u = Math.cos(a) * r * t * along, v = Math.sin(a) * r * t * d.swing;
          const [x, z] = d.wall === 'x' ? [hx + u, hz + v] : [hx + v, hz + u];
          expect(x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1, `${d.id} – ${id}`).toBe(false);
        }
        const R = PLAYER.capsuleRadius, clear = 0.3;
        const front: Box = d.wall === 'x' ? { x0: d.x - R, x1: d.x + R, z0: d.z - clear - 2 * R, z1: d.z + clear + 2 * R, y0: 0, y1: 2 } : { x0: d.x - clear - 2 * R, x1: d.x + clear + 2 * R, z0: d.z - R, z1: d.z + R, y0: 0, y1: 2 };
        expect(overlap(front, b), `${d.id} előtt – ${id}`).toBe(false);
      }
    }
  });
  it('a falon lévők nem takarnak ajtót, ablakot, kapcsolót vagy egymást', () => {
    const openings = [...DOORS.map((d) => ({ id: d.id, half: d.width / 2 + 0.08, y0: 0, y1: d.height + 0.08, x: d.x, z: d.z, along: d.wall })),
      ...WINDOWS.map((w) => ({ id: w.id, half: w.width / 2, y0: w.sill, y1: w.sill + w.height, x: w.x, z: w.z, along: 'x' as const })),
      ...SWITCHES.map((s) => ({ id: `kapcsoló:${s.room}`, half: 0.08, y0: 1.05, y1: 1.35, x: s.x, z: s.z, along: s.yaw % 180 === 0 ? 'x' as const : 'z' as const }))];
    for (const [i, h] of hung.entries()) {
      for (const o of openings) {
        const deep = HOUSE.outerWall, box: Box = o.along === 'x' ? { x0: o.x - o.half, x1: o.x + o.half, z0: o.z - deep, z1: o.z + deep, y0: o.y0, y1: o.y1 } : { x0: o.x - deep, x1: o.x + deep, z0: o.z - o.half, z1: o.z + o.half, y0: o.y0, y1: o.y1 };
        if (roomAt((h.box.x0 + h.box.x1) / 2, (h.box.z0 + h.box.z1) / 2) === h.room) expect(overlap(h.box, box), `${h.id} – ${o.id}`).toBe(false);
      }
      for (const k of hung.slice(i + 1)) expect(overlap(h.box, k.box), `${h.id} – ${k.id}`).toBe(false);
      for (const p of propBoxes()) expect(overlap(h.box, p.box), `${h.id} – ${p.model}`).toBe(false);
      for (const b of [...furnitureBoxes(), ...decorSolids()]) expect(overlap(h.box, b.box), `${h.id} – ${b.id}`).toBe(false);
    }
  });
  it('a közös képen a részek nem lógnak egymásra, és a kép a helyén marad', () => {
    const list = Object.entries(ART);
    for (const [i, [id, [x, y, w, h]]] of list.entries()) {
      expect(x + w <= ART_SIZE && y + h <= ART_SIZE, id).toBe(true);
      for (const [other, [ox, oy, ow, oh]] of list.slice(i + 1)) expect(x < ox + ow && ox < x + w && y < oy + oh && oy < y + h, `${id} – ${other}`).toBe(false);
    }
    const [u, v] = artUv('lake', 0.5, 0.5), [x, y, w, h] = ART.lake;
    expect(u * ART_SIZE).toBeCloseTo(x + w / 2);
    expect((1 - v) * ART_SIZE).toBeCloseTo(y + h / 2);
  });
  it('minden szobában van berendezés, kevés rajzolási hívással', () => {
    const decor = world.object.getObjectByName('decor')!;
    for (const room of ['living', 'hall', 'kitchen', 'pantry', 'bedroom', 'bath']) {
      const group = decor.getObjectByName(`decor:${room}`)!;
      expect(group.children.length, room).toBeGreaterThan(0);
      expect(group.children.length, room).toBeLessThanOrEqual(7);
    }
    let triangles = 0;
    decor.traverse((o) => { if (o instanceof Mesh) triangles += ((o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3) * (o instanceof InstancedMesh ? o.count : 1); });
    expect(triangles).toBeLessThan(160_000);
  });
  it('minden a szobáján belül marad, nem lóg ki a falból', () => {
    const p = new Vector3(), wall = (v: number, end: number) => (v === 0 || v === end ? HOUSE.outerWall : HOUSE.innerWall) / 2 - 0.001;
    for (const room of ['living', 'hall', 'kitchen', 'pantry', 'bedroom', 'bath']) world.object.getObjectByName(`decor:${room}`)!.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const r = ROOMS.find((q) => q.id === room)!, x0 = r.x0 + wall(r.x0, HOUSE.width), x1 = r.x1 - wall(r.x1, HOUSE.width), z0 = r.z0 + wall(r.z0, HOUSE.depth), z1 = r.z1 - wall(r.z1, HOUSE.depth);
      const a = o.geometry.getAttribute('position');
      let out = 0, where = '';
      for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); if (p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1 || p.y < -0.001 || p.y > HOUSE.ceiling) { out++; where = p.toArray().join(' '); } }
      expect(out, `${room} ${o.name} ${where}`).toBe(0);
    });
  });
});

describe('világosabb háló és karácsonyfa', () => {
  it('a mennyezeti izzó közvetlenül is megvilágítja a bútorokat', () => {
    world.setEnvironment('bedroom', new Texture());
    const bed = world.object.getObjectByName('decor:bedroom')!.getObjectByName('matte') as Mesh<never, MeshStandardMaterial>;
    const shader = { uniforms: {} as Record<string, { value: { r: number }[] }>, vertexShader: '', fragmentShader: 'void main() {\n#include <lights_fragment_begin>\n}' };
    bed.material.onBeforeCompile(shader as never, undefined as never);
    expect(shader.fragmentShader).toContain('RE_Direct(bulb');
    const [bulb, tree] = shader.uniforms['bulbColor']!.value;
    expect(bulb!.r).toBe(0);
    expect(tree!.r).toBeGreaterThan(0);
    world.toggleLamp('bedroom');
    expect(bulb!.r).toBeGreaterThan(4);
    world.toggleLamp('bedroom');
  });
  it('a fán égősor és díszek vannak, a fény a fa közepén ül', () => {
    const group = world.object.getObjectByName('christmasTree')!;
    for (const name of ['needles', 'bulbs', 'ornaments']) expect(group.getObjectByName(name), name).toBeDefined();
    expect(Math.hypot(LIGHTS.tree.x - DECOR.tree.x, LIGHTS.tree.z - DECOR.tree.z)).toBeLessThan(DECOR.tree.radius);
  });
});

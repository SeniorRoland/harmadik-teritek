import { BoxGeometry, type BufferGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { DOOR, MINE as M } from '../../src/config';
import { facesOut, ironDoorParts, isEntrance } from '../../src/world/mine/ironDoor';

/** A modell felépítése méterben: a kilincs −X, a zsanér +X felől van. */
function model(): Group {
  const root = new Group(), material = new MeshStandardMaterial();
  const box = (name: string, w: number, h: number, d: number, x: number, y: number, z = 0) => { const m = new Mesh(new BoxGeometry(w, h, d), material); m.name = name; m.position.set(x, y, z); root.add(m); };
  box('leaf', 1.13, 2.3, 0.067, 0, 1.15);
  box('handle', 0.15, 0.035, 0.18, -0.43, 1.17);
  for (const s of [-1, 1]) box('frame', 0.08, 2.3, 0.18, s * 0.627, 1.15);
  box('frame', 1.334, 0.1, 0.18, 0, 2.352);
  return root;
}
const span = (...list: BufferGeometry[]) => {
  const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const g of list) { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { b.x0 = Math.min(b.x0, p.getX(i)); b.x1 = Math.max(b.x1, p.getX(i)); b.y0 = Math.min(b.y0, p.getY(i)); b.y1 = Math.max(b.y1, p.getY(i)); b.z0 = Math.min(b.z0, p.getZ(i)); b.z1 = Math.max(b.z1, p.getZ(i)); } }
  return b;
};
const entrances = M.doors.filter(isEntrance), wallOf = (id: string) => (id === 'mine-front' ? M.plant : id === 'mine-container' ? M.container : M.compressor).wall;

describe('a bánya bejárati ajtói', () => {
  it('az üzem, a konténer és a kompresszorház kapja, a beltériek nem', () => {
    expect(entrances.map((d) => d.id)).toEqual(['mine-front', 'mine-container', 'mine-compressor']);
  });
  it.each(entrances.map((d) => [d.id, d] as const))('%s: a lap a nyílásban áll, a zsanértól indul, a tok eltakarja a fal élét', (id, def) => {
    const { leaf, frame } = ironDoorParts(def, model(), wallOf(id)), l = span(leaf.front, leaf.back), f = span(frame.front, frame.back), { inset, reveal } = M.ironDoor;
    expect(l.x0).toBeCloseTo(inset - DOOR.thickness / 2, 3);
    expect(l.x1).toBeLessThan(def.width - DOOR.thickness / 2);
    expect(l.y0).toBeCloseTo(0, 3);
    expect(l.y1).toBeLessThan(def.height);
    expect(f.x0).toBeLessThan(-def.width / 2);
    expect(f.x1).toBeGreaterThan(def.width / 2);
    expect(f.y1).toBeGreaterThan(def.height);
    expect(f.z1 - f.z0).toBeCloseTo(wallOf(id) + 2 * reveal, 3);
  });
  it('a kilincs a zsanérral szemközti oldalon van', () => {
    const { leaf } = ironDoorParts(entrances[0]!, model(), 0.3), p = leaf.front.getAttribute('position'), x: number[] = [];
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > M.ironDoor.thick / 2 + 0.01) x.push(p.getX(i));
    expect(Math.min(...x)).toBeGreaterThan(0.6);
  });
  it('a retesz a kilincs fölött, a helyiség felőli oldalon van', () => {
    const shelter = entrances.find((d) => d.id === 'mine-compressor')!;
    expect(facesOut(shelter)).toBe(true); // a retesz a helyi −Z oldalra kerül
    expect(M.bolt.y - 0.035).toBeGreaterThan(1.2);
  });
});

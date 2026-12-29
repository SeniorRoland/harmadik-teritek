import { Box3, type BufferGeometry, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MINE as M } from '../../src/config';
import { LoftKit } from '../../src/world/decor/LoftKit';
import { doorSeal, issueWindow, leafSeal, shadeInside, windowTrim } from '../../src/world/mine/pieces';

const built = (fill: (k: LoftKit) => void): BufferGeometry[] => { const k = new LoftKit(1); fill(k); return k.merged().map(([, g]) => g); };
const bounds = (parts: BufferGeometry[]): Box3 => { const b = new Box3(); for (const g of parts) { g.computeBoundingBox(); b.union(g.boundingBox!); } return b; };
/** Csak a felénk néző lapot találja el, ahogy a rajzolás is. */
const hit = (parts: BufferGeometry[], from: Vector3, to: Vector3): number | undefined => {
  const ray = new Raycaster(from, to.clone().sub(from).normalize());
  return ray.intersectObjects(parts.map((g) => new Mesh(g, new MeshBasicMaterial())))[0]?.distance;
};

describe('A bányaüzem apró tárgyai', () => {
  const door = M.doors.find((d) => d.id === 'mine-dispatch')!;
  // A szegecsek három milliméterre a lemezbe süllyednek.
  it('az ólompecsét az ajtótok előtt lóg, a lépcső felőli oldalon, a kilincs fölött', () => {
    const b = bounds(built(doorSeal)), trim = door.z - M.plant.partition / 2 - 0.012;
    expect(b.max.z).toBeLessThanOrEqual(trim + 0.003);
    expect(b.max.x).toBeLessThan(door.x - door.width / 2 + 0.02);
    expect(b.min.y).toBeGreaterThan(door.y! + 1);
    expect(b.max.y - b.min.y).toBeGreaterThan(0.15);
  });
  it('a pecsét másik füle az ajtólapon van, a lépcsőház felőli lapján', () => {
    const b = bounds(built(leafSeal));
    expect(b.min.z).toBeGreaterThanOrEqual(0.017);
    expect(b.max.x).toBeLessThan(door.width);
  });
  it('a lámpabura alulról is zárt', () => {
    const parts = built((k) => { k.at({ x: 0, y: 0, z: 0, yaw: 0 }); shadeInside(k, 'gloss', 0, [[0.19, 0], [0.18, 0.02], [0.06, 0.12], [0.04, 0.16]], 0xffffff); });
    for (let a = 0; a < 6; a++) for (const r of [0.08, 0.12, 0.17]) expect(hit(parts, new Vector3(Math.cos(a) * r, -1, Math.sin(a) * r), new Vector3(Math.cos(a) * r, 1, Math.sin(a) * r)), `${a} ${r}`).toBeLessThan(1.2);
  });
  it('a kiadóablak kerete mind a négy oldalon körbeér, mindkét helyiség felől', () => {
    const { z0, z1, y0, y1 } = M.windows.issue, parts = built(issueWindow), x = M.plant.lampRoom, mid = (z0 + z1) / 2 + 0.3;
    for (const side of [-1, 1]) for (const [y, z] of [[y1 + 0.02, mid], [y0 - 0.02, mid], [1.5, z0 - 0.02], [1.5, z1 + 0.02]] as const) expect(hit(parts, new Vector3(x + side, y, z), new Vector3(x, y, z)), `${side} ${y} ${z}`).toBeLessThan(0.95);
  });
  it('a külső ablakoknak a szoba felől szegélye és párkánya van', () => {
    const w = M.windows.guard, face = M.plant.z1 - M.plant.wall, parts = built((k) => windowTrim(k, w, face, -1, 0.1, 0xffffff)), x = (w.x0 + w.x1) / 2, y = (w.y0 + w.y1) / 2;
    for (const [px, py] of [[x, w.y1 + 0.03], [x, w.y0 - 0.03], [w.x0 - 0.03, y], [w.x1 + 0.03, y]] as const) expect(hit(parts, new Vector3(px, py, face - 1), new Vector3(px, py, face)), `${px} ${py}`).toBeLessThan(1);
    expect(hit(parts, new Vector3(x, y, face - 1), new Vector3(x, y, face))).toBeUndefined();
  });
});

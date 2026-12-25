import { describe, expect, it } from 'vitest';
import { DOORS, HOUSE, STREET, WINDOWS, YARD } from '../../src/config';
import { type Box, houseLayout, yardLayout } from '../../src/world/layout';

const house = houseLayout();
const inside = (b: Box, x: number, y: number, z: number) =>
  x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1;
const solid = (x: number, y: number, z: number) => house.walls.some((b) => inside(b, x, y, z));

describe('a ház alaprajza', () => {
  it('a külső fal 0,40 m, a belső 0,12 m vastag, a tengelyre középre állítva', () => {
    for (const [d, hit] of [[-0.19, true], [0.19, true], [-0.21, false], [0.21, false]] as const) {
      expect(solid(d, 1, 5), `nyugati fal ${d}`).toBe(hit);
      expect(solid(12 + d, 1, 5), `keleti fal ${d}`).toBe(hit);
    }
    for (const [d, hit] of [[-0.055, true], [0.055, true], [-0.065, false], [0.065, false]] as const) {
      expect(solid(5 + d, 1, 8), `belső fal ${d}`).toBe(hit);
    }
  });
  it('a falak a 2,75 m-es mennyezetig érnek', () => {
    expect(Math.max(...house.walls.map((b) => b.y1))).toBe(HOUSE.ceiling);
    expect(house.ceiling.y0).toBe(HOUSE.ceiling);
  });
  it.each(DOORS.filter((d) => d.id !== 'cellar'))('$id: a nyílás pontosan ajtóméretű', (d) => {
    const at = (along: number, y: number) => (d.wall === 'x' ? solid(d.x + along, y, d.z) : solid(d.x, y, d.z + along));
    const half = d.width / 2;
    expect(at(0, d.height - 0.01)).toBe(false);
    expect(at(half - 0.01, 1)).toBe(false);
    expect(at(-half + 0.01, 1)).toBe(false);
    expect(at(half + 0.01, 1)).toBe(true);
    expect(at(-half - 0.01, 1)).toBe(true);
    expect(at(0, d.height + 0.01)).toBe(true);
  });
  it('a pinceajtó fülkében áll, mögötte zárt a külső fal', () => {
    expect(solid(4, 1, 0.1)).toBe(false);
    expect(solid(4, 1, 0)).toBe(true);
    expect(solid(4, 2.2, 0.1)).toBe(true);
  });
  it.each(WINDOWS)('$id ablak: a nyílást üveg zárja', (w) => {
    const mid = w.sill + w.height / 2;
    expect(solid(w.x, mid, w.z)).toBe(false);
    expect(solid(w.x, w.sill - 0.01, w.z)).toBe(true);
    expect(solid(w.x, w.sill + w.height + 0.01, w.z)).toBe(true);
    expect(solid(w.x + w.width / 2 + 0.01, mid, w.z)).toBe(true);
    expect(house.glass.some((b) => inside(b, w.x, mid, w.z))).toBe(true);
  });
  it('a konyha és a nappali között nincs átjáró', () => {
    for (let z = 3.05; z < 4; z += 0.05) expect(solid(5, 1, z), `z=${z}`).toBe(true);
  });
});

describe('az udvar', () => {
  const yard = yardLayout();
  const blocked = (x: number, z: number) => yard.barriers.some((b) => inside(b, x, 0.4, z));
  it('a határ körben zárt', () => {
    const { x0, x1, z0 } = YARD.bounds, { walk, ridge } = STREET;
    for (let x = x0; x <= x1; x += 0.25) expect(blocked(x, z0), `x=${x}`).toBe(true);
    for (let z = z0; z <= YARD.gate.z; z += 0.25) expect(blocked(x0, z) && blocked(x1, z), `z=${z}`).toBe(true);
    // Az utca a szomszédok kerítése, a túloldali túrás és a két végén a hófúvás között zárt.
    for (let x: number = walk.x0; x <= walk.x1; x += 0.25) {
      expect(blocked(x, ridge.south), `túloldal x=${x}`).toBe(true);
      if (x < x0 || x > x1) expect(blocked(x, YARD.gate.z), `szomszéd x=${x}`).toBe(true);
    }
    for (let z: number = YARD.gate.z; z <= ridge.south; z += 0.25) expect(blocked(walk.x0, z) && blocked(walk.x1, z), `utcavég z=${z}`).toBe(true);
  });
  it('a kerítésen csak a kapunál lehet bemenni', () => {
    for (let x = YARD.bounds.x0; x <= YARD.bounds.x1; x += 0.25) {
      expect(blocked(x, YARD.gate.z), `x=${x}`).toBe(Math.abs(x - YARD.gate.x) >= YARD.gateWidth / 2);
    }
  });
});

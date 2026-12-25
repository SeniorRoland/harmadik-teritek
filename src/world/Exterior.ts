import { type BufferGeometry, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Shape } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FRAME, HOUSE, PLACEMENTS, ROOF, STRUCTURE, WINDOWS } from '../config';
import { boxesGeometry, metricUv } from './boxes';
import type { Box } from './layout';
import type { Surfaces } from './surfaces';

/** A tető kelet–nyugati gerinccel: oromfalak, héjazat, rajta hó. */
export function roofParts(): { gables: BufferGeometry; shell: BufferGeometry; snow: BufferGeometry; chimney: Box } {
  const o = HOUSE.outerWall / 2, y = HOUSE.ceiling + STRUCTURE.slab, mid = HOUSE.depth / 2;
  const half = mid + o, slope = ROOF.rise / half, reach = half + ROOF.overhang;
  /** Metszet a (z, y) síkban, X mentén kihúzva. */
  const extrude = (points: [number, number][], x0: number, x1: number) => {
    const shape = new Shape();
    points.forEach(([z, h], i) => (i ? shape.lineTo(-z, h) : shape.moveTo(-z, h)));
    shape.closePath();
    // A metszet X tengelye −Z lesz, a kihúzás +X felé megy.
    return metricUv(new ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0, 0, 0));
  };
  const layer = (from: number, to: number, x0: number, x1: number) => extrude([
    [mid - reach, y - ROOF.overhang * slope + from], [mid, y + ROOF.rise + from], [mid + reach, y - ROOF.overhang * slope + from],
    [mid + reach, y - ROOF.overhang * slope + to], [mid, y + ROOF.rise + to], [mid - reach, y - ROOF.overhang * slope + to],
  ], x0, x1);
  const triangle: [number, number][] = [[-o, y], [mid, y + ROOF.rise], [HOUSE.depth + o, y]];
  const { width, height } = ROOF.chimney, f = PLACEMENTS.fireplace;
  const top = y + (1 - Math.abs(f.z - mid) / half) * ROOF.rise;
  return {
    gables: mergeGeometries([extrude(triangle, -o, 0), extrude(triangle, HOUSE.width, HOUSE.width + o)]),
    shell: layer(0, ROOF.thickness, -o - ROOF.overhang, HOUSE.width + o + ROOF.overhang),
    snow: layer(ROOF.thickness, ROOF.thickness + ROOF.snow, -o - ROOF.overhang + 0.04, HOUSE.width + o + ROOF.overhang - 0.04),
    chimney: { x0: f.x, x1: f.x + width, z0: f.z - width / 2, z1: f.z + width / 2, y0: y, y1: top + height },
  };
}

/** Ablakkeretek osztóval. Az üveg síkja választja el a belső és a külső felüket. */
export function windowFrames(inside: boolean): Box[] {
  const { width: f, depth, mullion } = FRAME, half = HOUSE.outerWall / 2 + depth;
  return WINDOWS.flatMap((w) => {
    const x0 = w.x - w.width / 2, x1 = w.x + w.width / 2, y0 = w.sill, y1 = w.sill + w.height;
    // A déli falon a nagyobb Z van kint, az északin a kisebb.
    const north = (w.z > HOUSE.depth / 2) === inside;
    const range = (size: number) => (north ? { z0: w.z - size, z1: w.z } : { z0: w.z, z1: w.z + size });
    const wall = range(half), sill = range(half + depth), bar = range(mullion / 2), yBar = y0 + w.height * 0.62;
    return [
      { x0: x0 - f, x1: x0, y0: y0 - f, y1: y1 + f, ...wall }, { x0: x1, x1: x1 + f, y0: y0 - f, y1: y1 + f, ...wall },
      { x0, x1, y0: y1, y1: y1 + f, ...wall }, { x0, x1, y0: y0 - f, y1: y0, ...sill },
      { x0: w.x - mullion / 2, x1: w.x + mullion / 2, y0, y1, ...bar }, { x0, x1, y0: yBar, y1: yBar + mullion, ...bar },
    ];
  });
}

export function createExterior(surfaces: Surfaces): Group {
  const object = new Group();
  object.name = 'roof';
  const add = (geometry: BufferGeometry, material: MeshStandardMaterial) => {
    const mesh = new Mesh(geometry, material);
    mesh.receiveShadow = true;
    object.add(mesh);
    return mesh;
  };
  const { gables, shell, snow, chimney } = roofParts();
  add(gables, surfaces.outdoor('plaster'));
  add(shell, surfaces.outdoor('wood', 0x6a5a4c));
  add(snow, surfaces.outdoor('snow'));
  // Téglakémény kiugró koszorúval, a tetején hó, középen a sötét kürtő.
  const { cap, capHeight, snow: snowOnCap, wall } = ROOF.chimney, c = chimney;
  const head: Box = { x0: c.x0 - cap, x1: c.x1 + cap, y0: c.y1 - capHeight, y1: c.y1, z0: c.z0 - cap, z1: c.z1 + cap };
  const flue = { x0: c.x0 + wall, x1: c.x1 - wall, z0: c.z0 + wall, z1: c.z1 - wall };
  add(boxesGeometry([{ ...c, y1: head.y0 }, head]), surfaces.outdoor('brick')).name = 'chimney';
  const top = { y0: c.y1, y1: c.y1 + snowOnCap };
  add(boxesGeometry([
    { ...head, ...top, x1: flue.x0 }, { ...head, ...top, x0: flue.x1 }, { ...flue, ...top, z0: head.z0, z1: flue.z0 }, { ...flue, ...top, z0: flue.z1, z1: head.z1 },
  ]), surfaces.outdoor('snow'));
  add(boxesGeometry([{ ...flue, y0: c.y1, y1: c.y1 + 0.004 }]), new MeshStandardMaterial({ color: 0x050404, roughness: 1 }));
  return object;
}

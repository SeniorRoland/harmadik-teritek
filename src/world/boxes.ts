import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Matrix4, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Box } from './layout';

/** Az UV-t méterben adja meg, a lap síkjában, hogy a textúra minden felületen egyforma méretű legyen. */
export function metricUv(geometry: BufferGeometry): BufferGeometry {
  const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal'), uv = geometry.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    if (ny >= nx && ny >= nz) uv.setXY(i, p.getX(i), -p.getZ(i));
    else if (nx >= nz) uv.setXY(i, -p.getZ(i) * Math.sign(n.getX(i)), p.getY(i));
    else uv.setXY(i, p.getX(i) * Math.sign(n.getZ(i)), p.getY(i));
  }
  return geometry;
}

/** Téglatestek egyetlen geometriában, hogy egy rajzolási hívás legyen. */
export function boxesGeometry(boxes: readonly Box[]): BufferGeometry {
  const parts = boxes.map((b) => new BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0)
    .translate((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2));
  const merged = metricUv(mergeGeometries(parts));
  for (const p of parts) p.dispose();
  return merged;
}

/** Az origóban álló, Y mentén fekvő rudat a két pont közé viszi. */
export function beamMatrix(from: readonly [number, number, number], to: readonly [number, number, number]): Matrix4 {
  const a = new Vector3(...from), b = new Vector3(...to), dir = b.clone().sub(a);
  const m = new Matrix4().lookAt(new Vector3(), dir, Math.abs(dir.y) > 0.9 * dir.length() ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).multiply(new Matrix4().makeRotationX(Math.PI / 2));
  return m.setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** Rúd két pont között, téglalap keresztmetszettel. */
export function beam(from: readonly [number, number, number], to: readonly [number, number, number], width: number, depth: number): BufferGeometry {
  return new BoxGeometry(width, Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]), depth).applyMatrix4(beamMatrix(from, to));
}

/** Négyszöglap négy sarokból, kétoldalas anyaghoz. */
export function quad(...c: [number[], number[], number[], number[]]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([...c[0], ...c[1], ...c[2], ...c[0], ...c[2], ...c[3]], 3));
  g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  g.computeVertexNormals();
  return g;
}

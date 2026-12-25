import { BoxGeometry, type BufferGeometry } from 'three';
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

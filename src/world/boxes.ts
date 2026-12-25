import { BoxGeometry, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Box } from './layout';

/** Téglatestek egyetlen geometriában, hogy egy rajzolási hívás legyen. */
export function boxesGeometry(boxes: readonly Box[]): BufferGeometry {
  const parts = boxes.map((b) => new BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0)
    .translate((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2));
  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

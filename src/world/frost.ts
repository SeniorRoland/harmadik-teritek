import { type BufferGeometry, ExtrudeGeometry, PlaneGeometry, Shape } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FROST, HOUSE, WINDOW_MODEL, WINDOWS } from '../config';
import { metricUv } from './boxes';

interface Pane { x0: number; x1: number; y0: number; y1: number; z: number }

/** Az üvegtáblák téglalapjai: az egymást érő háromszögek egy táblához tartoznak. */
export function panes(glass: readonly BufferGeometry[]): Pane[] {
  const found: Pane[] = [];
  for (const g of glass) {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i += 3) {
      const x = [p.getX(i), p.getX(i + 1), p.getX(i + 2)], y = [p.getY(i), p.getY(i + 1), p.getY(i + 2)];
      const t: Pane = { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y), z: Math.min(p.getZ(i), p.getZ(i + 1), p.getZ(i + 2)) };
      // Egy háromszög több eddigi darabot is összeköthet.
      for (let k = found.length - 1; k >= 0; k--) {
        const f = found[k]!;
        if (t.x0 > f.x1 || t.x1 < f.x0 || t.y0 > f.y1 || t.y1 < f.y0) continue;
        t.x0 = Math.min(t.x0, f.x0); t.x1 = Math.max(t.x1, f.x1);
        t.y0 = Math.min(t.y0, f.y0); t.y1 = Math.max(t.y1, f.y1);
        t.z = Math.min(t.z, f.z);
        found.splice(k, 1);
      }
      found.push(t);
    }
  }
  return found;
}

/** Jégvirágos lap minden tábla külső oldalán. A képet táblánként tükrözzük, hogy ne ismétlődjön. */
export function frostGeometry(glass: readonly BufferGeometry[]): BufferGeometry | undefined {
  const all = panes(glass);
  if (!all.length) return undefined;
  return mergeGeometries(all.map(({ x0, x1, y0, y1, z }, i) => {
    const g = new PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z - FROST.lift);
    const uv = g.getAttribute('uv');
    if (i % 2) for (let k = 0; k < uv.count; k++) uv.setX(k, 1 - uv.getX(k));
    return g;
  }));
}

/** Hókupac a külső párkányon: hátul magasabb, elöl lekerekített. */
export function sillSnow(w: (typeof WINDOWS)[number]): BufferGeometry {
  const back = w.z - HOUSE.outerWall / 2 + WINDOW_MODEL.inset + WINDOW_MODEL.halfDepth, depth = w.z + HOUSE.outerWall / 2 + FROST.sill.over - back;
  const { height } = FROST.sill, shape = new Shape();
  shape.moveTo(0, 0);
  shape.lineTo(-depth, 0);
  shape.bezierCurveTo(-depth - 0.015, height * 0.5, -depth * 0.8, height * 0.75, -depth * 0.5, height * 0.8);
  shape.quadraticCurveTo(-depth * 0.2, height * 0.85, 0, height);
  shape.closePath();
  const width = w.width - 0.01;
  // A metszet X tengelye −Z lesz, a kihúzás +X felé megy.
  return metricUv(new ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 6 }).rotateY(Math.PI / 2).translate(w.x - width / 2, w.sill, back));
}

import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { TREE } from '../config';
import { seeded } from './random';

const { spruce: S } = TREE;
type Branching = Pick<typeof TREE.bare | typeof TREE.sparse, 'height' | 'radius' | 'children' | 'segments' | 'sides'>;
const GOLDEN = 2.39996;

/** Csupasz lombhullató fa: törzs, ágak, gallyak. Az ágak enyhén kanyarognak, és a fény felé kapaszkodnak. */
export function bareTree(seed: number, B: Branching = TREE.bare): BufferGeometry {
  const rnd = seeded(seed * 7919), spread = (v: number) => (rnd() - 0.5) * 2 * v;
  const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  const side = new Vector3(), up = new Vector3(), n = new Vector3();

  const branch = (from: Vector3, heading: Vector3, length: number, radius: number, level: number): void => {
    const segments = B.segments[level]!, sides = B.sides[level]!, first = position.length / 3;
    const p = from.clone(), dir = heading.clone().normalize();
    const nodes: { p: Vector3; dir: Vector3; r: number; t: number }[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments, flare = level === 0 ? 1 + 0.9 * Math.max(0, 1 - t * 7) ** 2 : 1;
      const r = radius * (1 - t * (level === 0 ? 0.72 : 0.85)) * flare;
      nodes.push({ p: p.clone(), dir: dir.clone(), r, t });
      side.set(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0).cross(dir).normalize();
      up.crossVectors(dir, side);
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        n.set(0, 0, 0).addScaledVector(side, Math.cos(a)).addScaledVector(up, Math.sin(a));
        position.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
        normal.push(n.x, n.y, n.z);
        uv.push((k / sides) * Math.max(1, Math.round((radius * 7) / 0.8)) * 0.8, t * length);
        if (i < segments && k < sides) {
          const c = first + i * (sides + 1) + k, d = c + sides + 1;
          index.push(c, c + 1, d, c + 1, d + 1, d);
        }
      }
      p.addScaledVector(dir, length / segments);
      const bend = level === 0 ? 0.09 : 0.2;
      dir.x += spread(bend); dir.z += spread(bend); dir.y += spread(bend * 0.6) + (level === 0 ? 0 : 0.07);
      dir.normalize();
    }
    const children = B.children[level];
    if (children === undefined) return;
    const start = level === 0 ? 0.34 : 0.22;
    for (let i = 0; i < children; i++) {
      const t = Math.min(0.99, start + (1 - start) * ((i + 0.3 + rnd() * 0.6) / children));
      const at = Math.min(segments - 1, Math.floor(t * segments)), a = nodes[at]!, b = nodes[at + 1]!, k = t * segments - at;
      const origin = a.p.clone().lerp(b.p, k), angle = i * GOLDEN + spread(0.5);
      side.set(Math.abs(a.dir.y) > 0.9 ? 1 : 0, Math.abs(a.dir.y) > 0.9 ? 0 : 1, 0).cross(a.dir).normalize();
      up.crossVectors(a.dir, side);
      const lean = (level === 0 ? 0.95 - 0.35 * t : 0.75) + spread(0.18);
      const out = a.dir.clone().multiplyScalar(Math.cos(lean)).addScaledVector(side, Math.sin(lean) * Math.cos(angle)).addScaledVector(up, Math.sin(lean) * Math.sin(angle));
      const r = (a.r + (b.r - a.r) * k) * (level === 0 ? 0.52 : 0.6);
      branch(origin, out, length * (level === 0 ? 0.62 - 0.28 * t : 0.55 - 0.2 * t) * (0.8 + rnd() * 0.4), Math.max(r, 0.0035), level + 1);
    }
  };
  branch(new Vector3(0, -0.1, 0), new Vector3(spread(0.06), 1, spread(0.06)), B.height * 0.82, B.radius, 0);

  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** Lucfenyő tűlevelei: lehajló, tető alakú ágak körben, emeletenként. */
export function spruce(seed: number): BufferGeometry {
  const rnd = seeded(seed * 104729);
  const position: number[] = [], uv: number[] = [], index: number[] = [];
  const SEGMENTS = 3;
  for (let w = 0; w < S.whorls; w++) {
    const t = w / (S.whorls - 1), y = 0.55 + (S.height - 0.75) * t ** 0.92;
    const reach = S.radius * (1 - t) ** 0.8 + 0.16, count = Math.round(12 - 7 * t);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + w * GOLDEN + (rnd() - 0.5) * 0.5, long = reach * (0.8 + rnd() * 0.35);
      const cos = Math.cos(a), sin = Math.sin(a), wide = long * 0.36 + 0.07, droop = (0.42 - 0.75 * t) * (0.8 + rnd() * 0.4);
      const first = position.length / 3, height = y + (rnd() - 0.5) * 0.14;
      for (let s = 0; s <= SEGMENTS; s++) {
        const along = s / SEGMENTS, r = along * long;
        // Az ág előbb lehajlik, a vége kissé felkunkorodik.
        const h = height - droop * long * (along * 1.25 - 0.45 * along ** 3);
        for (const e of [-1, 0, 1]) {
          position.push(cos * r - sin * e * wide, h - Math.abs(e) * wide * 0.42, sin * r + cos * e * wide);
          uv.push(along, 0.5 + e * 0.42);
        }
        if (s < SEGMENTS) for (let e = 0; e < 2; e++) {
          const c = first + s * 3 + e, d = c + 3;
          index.push(c, c + 1, d, c + 1, d + 1, d);
        }
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // A lapok két oldala egy anyag: a normál mindig felfelé nézzen, különben fele fekete és hómentes volna.
  const n = g.getAttribute('normal');
  for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}

export const spruceTrunk = (): BufferGeometry => new CylinderGeometry(0.02, S.trunk, S.height, 9, 4).translate(0, S.height / 2 - 0.05, 0);

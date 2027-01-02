import { CylinderGeometry, ExtrudeGeometry, Mesh, MeshStandardMaterial, Shape } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHAPTER5, GROUND } from '../config';
import { beam } from './boxes';
import type { Surfaces } from './surfaces';

const { x, z, yawDeg, size: [WIDTH, HEIGHT, LENGTH], color } = CHAPTER5.fuelCan;

/** Gábor benzineskannája (SPEC-5 5.): lemezkanna, a hóban az oldalára dőlve. Saját geometria. */
export function createFuelCan(surfaces: Surfaces): Mesh {
  const r = 0.045, l = LENGTH / 2, h = HEIGHT, w = WIDTH, bevel = 0.018;
  const side = new Shape();
  // Elöl a felső sarka le van vágva: ott ül a kupak.
  side.moveTo(-l + r, 0).lineTo(l - r, 0).quadraticCurveTo(l, 0, l, r).lineTo(l, h - 0.1).lineTo(l - 0.1, h).lineTo(-l + r, h).quadraticCurveTo(-l, h, -l, h - r).lineTo(-l, r).quadraticCurveTo(-l, 0, -l + r, 0);
  const plain = (g: ExtrudeGeometry | CylinderGeometry | ReturnType<typeof beam>) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };
  const body = new ExtrudeGeometry(side, { depth: w - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 5 }).translate(0, 0, -w / 2 + bevel);
  const ribs = [-1, 1].flatMap((s) => [[[-l + 0.07, 0.06], [l - 0.07, h - 0.11]], [[-l + 0.07, h - 0.07], [l - 0.07, 0.06]]].map(([a, b]) => beam([a![0]!, a![1]!, s * w / 2], [b![0]!, b![1]!, s * w / 2], 0.022, 0.012)));
  const handles = [-1, 0, 1].flatMap((k) => [beam([-0.11, h + 0.045, k * 0.045], [0.06, h + 0.045, k * 0.045], 0.014, 0.014), beam([-0.11, h - 0.005, k * 0.045], [-0.11, h + 0.045, k * 0.045], 0.014, 0.014), beam([0.06, h - 0.005, k * 0.045], [0.06, h + 0.045, k * 0.045], 0.014, 0.014)]);
  const cap = new CylinderGeometry(0.032, 0.036, 0.06, 14).rotateZ(-Math.PI / 4).translate(l - 0.035, h - 0.035, 0);
  const geometry = mergeGeometries([body, ...ribs, ...handles, cap].map(plain));
  const mesh = new Mesh(geometry, surfaces.paint(new MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.35, name: 'fuel-can' })));
  mesh.name = 'fuelCan';
  mesh.rotation.set(-Math.PI / 2 + 0.06, 0, (yawDeg * Math.PI) / 180);
  mesh.position.set(x, GROUND.level + w / 2 - 0.02, z);
  return mesh;
}

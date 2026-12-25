import { ConeGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, type BufferGeometry, type Material } from 'three';
import { PAST_1994 } from '../config';
import { boxesGeometry } from './boxes';
import type { Box } from './layout';
import { past1994Boxes } from './propLayout';

/** Az 1994-es karácsony: fa, három családi teríték és egy negyedik, üres. Ideiglenes alakzatok, az M5 cseréli modellekre. */
export function createPast1994(): Group {
  const group = new Group();
  group.name = 'past1994';
  group.visible = false;
  const layout = past1994Boxes();
  const standard = (color: number) => new MeshStandardMaterial({ color, roughness: 0.8 });
  const add = (geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  add(boxesGeometry(layout.chairs), standard(0x6e6e6e));
  add(boxesGeometry([layout.door]), standard(0x747474));

  const { plate, food, glass, tree } = PAST_1994;
  const plateShape = new CylinderGeometry(plate.radius, plate.radius * 0.7, plate.height, 24);
  const foodShape = new CylinderGeometry(food.radius, food.radius * 0.8, food.height, 20);
  const glassShape = new CylinderGeometry(glass.radius, glass.radius, glass.height, 12);
  const china = standard(0xe6e2d8), soup = standard(0xb0431e), clear = standard(0x9fb0b4);
  const middle = (b: Box) => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2] as const;
  for (const b of layout.familySettings) {
    const [x, z] = middle(b);
    add(plateShape, china, x, b.y0 + plate.height / 2, z);
    add(foodShape, soup, x, b.y0 + plate.height + food.height / 2, z);
    add(glassShape, clear, x + plate.radius, b.y0 + glass.height / 2, z - plate.radius);
  }
  // A negyedik teríték: csak a tiszta tányér.
  const [ex, ez] = middle(layout.emptySetting);
  add(plateShape, china, ex, layout.emptySetting.y0 + plate.height / 2, ez);

  add(new CylinderGeometry(0.05, 0.06, tree.trunk, 10), standard(0x4a3524), tree.x, tree.trunk / 2, tree.z);
  const green = standard(0x24472c);
  const tier = (tree.height - tree.trunk) / (tree.tiers * 0.62 + 0.38);
  for (let i = 0; i < tree.tiers; i++) {
    const radius = tree.radius * (1 - (i / tree.tiers) * 0.72);
    add(new ConeGeometry(radius, tier, 18), green, tree.x, tree.trunk + tier * (0.5 + i * 0.62), tree.z);
  }
  // Gyertyafények spirálban a fa palástján.
  const lights = new InstancedMesh(new SphereGeometry(0.018, 8, 6), new MeshBasicMaterial({ color: 0xffc46a }), tree.lights);
  lights.material.color.multiplyScalar(4);
  const place = new Matrix4();
  for (let i = 0; i < tree.lights; i++) {
    const h = (i + 0.5) / tree.lights, angle = i * 2.4, r = tree.radius * (1 - h) * 0.95 + 0.02;
    lights.setMatrixAt(i, place.makeTranslation(tree.x + Math.cos(angle) * r, tree.trunk + h * (tree.height - tree.trunk), tree.z + Math.sin(angle) * r));
  }
  group.add(lights);
  return group;
}

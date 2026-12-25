import { ConeGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, type BufferGeometry, type Material } from 'three';
import { PAST_1994 } from '../config';
import { past1994Boxes } from './propLayout';

/** Az 1994-es karácsony saját geometriájú része: a fa és az étel. A bútort és a terítéket a `Props` rakja hozzá. */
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

  const { food, tree } = PAST_1994;
  const foodShape = new SphereGeometry(food.radius, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, food.height / food.radius, 1);
  const meal = standard(0xb0431e);
  for (const b of layout.familySettings) add(foodShape, meal, (b.x0 + b.x1) / 2, b.y0 + food.lift, (b.z0 + b.z1) / 2);

  add(new CylinderGeometry(0.05, 0.06, tree.trunk, 10), standard(0x4a3524), tree.x, tree.trunk / 2, tree.z);
  const tier = (tree.height - tree.trunk) / (tree.tiers * 0.62 + 0.38);
  const green = new MeshStandardMaterial({ color: 0x24472c, roughness: 0.95, flatShading: true });
  for (let i = 0; i < tree.tiers; i++) {
    const cone = new ConeGeometry(tree.radius * (1 - (i / tree.tiers) * 0.72), tier, 40, 5);
    // Tűlevelek helyett tépett szélű palást.
    const p = cone.getAttribute('position');
    for (let k = 0; k < p.count; k++) {
      const s = 1 - 0.28 * Math.abs(Math.sin(k * 12.9898 + i * 7.1));
      p.setXYZ(k, p.getX(k) * s, p.getY(k) - (1 - s) * 0.12, p.getZ(k) * s);
    }
    cone.computeVertexNormals();
    add(cone, green, tree.x, tree.trunk + tier * (0.5 + i * 0.62), tree.z);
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

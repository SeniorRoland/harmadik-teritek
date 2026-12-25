import { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry } from 'three';
import { YARD } from '../config';
import { boxesGeometry } from './boxes';
import { yardLayout } from './layout';

/** Az udvar: hó, kerítés kapunyílással, távoli falusi fények. */
export function createYard(): Group {
  const layout = yardLayout();
  const object = new Group();
  object.name = 'yard';
  const add = (boxes: Parameters<typeof boxesGeometry>[0], color: number) => {
    const mesh = new Mesh(boxesGeometry(boxes), new MeshStandardMaterial({ color, roughness: 1 }));
    mesh.receiveShadow = true;
    object.add(mesh);
  };
  add([...layout.ground, ...layout.snowbank], 0xb4b8be);
  add(layout.fence, 0x4c4c4c);

  const lamp = new SphereGeometry(YARD.villageLightRadius, 8, 6);
  const glow = new MeshBasicMaterial({ color: 0xffc27a, fog: false });
  for (const l of YARD.villageLights) {
    const mesh = new Mesh(lamp, glow);
    mesh.position.set(l.x, l.y, l.z);
    object.add(mesh);
  }
  return object;
}

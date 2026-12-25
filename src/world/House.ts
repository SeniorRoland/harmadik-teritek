import { DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { DOORS } from '../config';
import { boxesGeometry } from './boxes';
import { Door } from './Door';
import { houseLayout } from './layout';

/** A szürke ház: falak, padló, mennyezet, üveg, ajtók. A végleges anyagok az M5-ben jönnek. */
export function createHouse(): { object: Group; doors: Door[] } {
  const layout = houseLayout();
  const object = new Group();
  object.name = 'house';
  const add = (boxes: Parameters<typeof boxesGeometry>[0], material: MeshStandardMaterial, shadow = true) => {
    const mesh = new Mesh(boxesGeometry(boxes), material);
    mesh.castShadow = mesh.receiveShadow = shadow;
    object.add(mesh);
  };
  add([...layout.walls, layout.ceiling], new MeshStandardMaterial({
    // A falak mindkét oldala árnyékol, különben a sarkokban átszivárog a tűz fénye.
    color: 0x9a9a9a, roughness: 0.95, shadowSide: DoubleSide,
  }));
  add([layout.floor], new MeshStandardMaterial({ color: 0x5c5c5c, roughness: 0.9 }));
  add(layout.glass, new MeshStandardMaterial({
    color: 0x223040, roughness: 0.1, transparent: true, opacity: 0.3, depthWrite: false,
  }), false);

  const doorMaterial = new MeshStandardMaterial({ color: 0x747474, roughness: 0.8 });
  const doors = DOORS.map((d) => new Door(d, doorMaterial));
  for (const d of doors) object.add(d.object);
  return { object, doors };
}

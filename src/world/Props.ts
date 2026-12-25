import { Group, Mesh, MeshStandardMaterial } from 'three';
import type { ClueId } from '../story/types';
import { boxesGeometry } from './boxes';
import type { Box } from './layout';
import { cellarHookBox, familyPhotoBox, footprintBoxes, photoBox, propBoxes } from './propLayout';

/** A tárgyak szürke helyettesítő dobozai. A modelleket az M5 tölti be a helyükre. */
export class Props {
  readonly object = new Group();
  /** Kézbe vehető tárgyak: vizsgálat közben eltűnnek a helyükről. */
  readonly takeable: Readonly<Partial<Record<ClueId, Mesh>>>;

  constructor() {
    this.object.name = 'props';
    const material = (color: number) => new MeshStandardMaterial({ color, roughness: 0.85 });
    const add = (boxes: readonly Box[], color: number, shadow = true) => {
      const mesh = new Mesh(boxesGeometry(boxes), material(color));
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      this.object.add(mesh);
      return mesh;
    };
    const props = propBoxes();
    add(props.filter((p) => p.solid).map((p) => p.box), 0x6e6e6e);
    add([...props.filter((p) => !p.solid).map((p) => p.box), cellarHookBox()], 0xa8a8a8);
    add(footprintBoxes(), 0x59616e, false);
    this.takeable = { photo: add([photoBox()], 0xd8d2c4, false), familyPhoto: add([familyPhotoBox()], 0x4a4038, false) };
  }
}

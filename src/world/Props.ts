import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import type { ClueId } from '../story/types';
import { boxesGeometry } from './boxes';
import type { Box } from './layout';
import { createPast1994 } from './Past1994';
import { cellarHookBox, familyPhotoBox, footprintBoxes, isTodayOnly, photoBox, propBoxes } from './propLayout';

/** A tárgyak szürke helyettesítő dobozai. A modelleket az M5 tölti be a helyükre. */
export class Props {
  readonly object = new Group();
  /** Ami 1994-ben nem volt így: székek, terítékek, lábas, a padlón lévő fénykép. */
  readonly present = new Group();
  readonly past1994 = createPast1994();
  /** A keretes kép előlapja. A textúráját a `FamilyPhoto` adja. */
  readonly pictureFace = new MeshStandardMaterial({ color: 0x8d8070, roughness: 0.6 });
  /** Kézbe vehető tárgyak: vizsgálat közben eltűnnek a helyükről. */
  readonly takeable: Readonly<Partial<Record<ClueId, Mesh>>>;

  constructor() {
    this.object.name = 'props';
    this.object.add(this.present, this.past1994);
    const material = (color: number) => new MeshStandardMaterial({ color, roughness: 0.85 });
    const add = (boxes: readonly Box[], color: number, shadow = true, parent: Group = this.object) => {
      const mesh = new Mesh(boxesGeometry(boxes), material(color));
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const props = propBoxes();
    const pick = (solid: boolean, today: boolean) =>
      props.filter((p) => p.solid === solid && isTodayOnly(p) === today).map((p) => p.box);
    add(pick(true, false), 0x6e6e6e);
    add([...pick(false, false), cellarHookBox()], 0xa8a8a8);
    add(pick(true, true), 0x6e6e6e, true, this.present);
    add(pick(false, true), 0xa8a8a8, true, this.present);
    add(footprintBoxes(), 0x59616e, false);
    this.takeable = { photo: add([photoBox()], 0xd8d2c4, false, this.present), familyPhoto: this.addPicture() };
  }

  setPast(on: boolean): void {
    this.present.visible = !on;
    this.past1994.visible = on;
  }

  private addPicture(): Mesh {
    const b = familyPhotoBox();
    const frame = new MeshStandardMaterial({ color: 0x4a4038, roughness: 0.7 });
    // A −x lap néz a szobába.
    const mesh = new Mesh(new BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0), [frame, this.pictureFace, frame, frame, frame, frame]);
    mesh.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
    this.object.add(mesh);
    return mesh;
  }
}

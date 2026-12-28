import { BoxGeometry, CylinderGeometry, Group, type Material, Mesh, MeshStandardMaterial, type Object3D, type Texture } from 'three';
import { DECOR, FOOD, NEAR_ONLY } from '../config';
import { MODELS, type ModelId } from '../core/assetManifest';
import type { ClueId } from '../story/types';
import { boxesGeometry } from './boxes';
import { fitModel, placeModel } from './fitModel';
import { createBlindMirror } from './BlindMirror';
import { FallenChair } from './FallenChair';
import type { Box } from './layout';
import { createPast1994 } from './Past1994';
import { RoomMaterials } from './RoomMaterials';
import { roomAt } from './rooms';
import { cellarHookBox, familyPhotoBox, isCoat, isTea, isTodayOnly, past1994Boxes, photoBox, type PropBox, propBoxes, tableclothBoxes } from './propLayout';

interface Slot { parent: Group; boxes: PropBox[]; placeholder: Mesh; room?: string }
/** Átlátszó vagy túl apró tárgyak: az árnyékuk csak zavarna. */
const SHADOWLESS: readonly ModelId[] = ['glassCup', 'cutlery'];

const isSmall = (p: PropBox): boolean => (NEAR_ONLY.models as readonly ModelId[]).includes(p.model);
const roomOf = (b: Box): string => roomAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);

/** A ház tárgyai. Amíg egy modell nincs betöltve, azonos méretű szürke doboz áll a helyén. */
export class Props {
  readonly object = new Group();
  /** Ami 1994-ben nem volt így: székek, terítékek, lábas, a padlón lévő fénykép. */
  readonly present = new Group();
  readonly past1994 = createPast1994();
  /** Marci bácsi termosza és bögréje: amíg le nem teszi, nincs ott. */
  readonly tea = new Group();
  /** Dani kabátja a fogason. */
  readonly coat = new Group();
  /** Papa széke: feldőlve fekszik, amíg az álarcos fel nem állítja. */
  readonly chair = new FallenChair();
  /** A keretes kép előlapja. A textúráját a `FamilyPhoto` adja. */
  readonly pictureFace = new MeshStandardMaterial({ color: 0x8d8070, roughness: 0.6 });
  /** Kézbe vehető tárgyak: vizsgálat közben eltűnnek a helyükről. */
  readonly takeable: Readonly<Partial<Record<ClueId, Mesh>>>;
  /** Helyiségenként a benne lévő tárgyak anyagai, a tükröződésükhöz. */
  private readonly materials = new RoomMaterials();
  private readonly slots = new Map<ModelId, Slot[]>();
  /** Apró beltéri tárgyak: az utcáról nem látszanak, ezért ott nem is rajzolódnak ki. */
  private readonly small = new Group();

  constructor() {
    this.object.name = 'props';
    this.object.add(this.present, this.past1994, this.tea, this.coat, this.small);
    this.tea.visible = this.coat.visible = false;
    this.past1994.traverse((o) => { if (o instanceof Mesh) this.materials.track('living', o.material as Material); });
    const props = propBoxes();
    this.reserve(props.filter((p) => !isTodayOnly(p) && !isTea(p) && !isCoat(p) && !isSmall(p)), this.object);
    this.reserve(props.filter(isSmall), this.small);
    this.reserve(props.filter(isTea), this.tea);
    this.reserve(props.filter(isCoat), this.coat);
    this.reserve(props.filter((p) => isTodayOnly(p) && !p.lying), this.present);
    this.present.add(this.chair.object);
    this.reserve([this.chair.box], this.chair.object, 'living');
    this.reserve(past1994Boxes().pieces, this.past1994);

    const add = (boxes: readonly Box[], color: number, roughness: number, parent: Group) => {
      const mesh = new Mesh(boxesGeometry(boxes), new MeshStandardMaterial({ color, roughness }));
      mesh.receiveShadow = true;
      parent.add(mesh);
      this.materials.track(roomOf(boxes[0]!), mesh.material);
      return mesh;
    };
    add([cellarHookBox()], 0x6b655c, 0.5, this.object);
    // Csengőgomb a bejárat mellett, kívül: réz lap, fehér gomb.
    const bell = DECOR.bell, plate = (w: number, h: number, d: number): Box => ({ x0: bell.x - w, x1: bell.x + w, y0: bell.y - h, y1: bell.y + h, z0: bell.z, z1: bell.z + d });
    add([plate(0.026, 0.04, 0.008)], 0x8a6a34, 0.45, this.object);
    add([plate(0.011, 0.011, 0.015)], 0xd9d2c0, 0.5, this.object);
    const mirror = createBlindMirror();
    this.materials.track('bath', mirror.material);
    this.object.add(mirror);
    add(tableclothBoxes(), 0xb9b0a0, 0.95, this.object);
    this.addMeals(props);
    this.takeable = { photo: add([photoBox()], 0xd8d2c4, 0.7, this.present), familyPhoto: this.addPicture() };
  }

  /** Igaz, ha az apróságok most tűntek el vagy jelentek meg. */
  showSmall(on: boolean): boolean {
    if (this.small.visible === on) return false;
    this.small.visible = on;
    return true;
  }

  setPast(on: boolean): void {
    this.present.visible = !on;
    this.past1994.visible = on;
  }

  /** Még szürke dobozként álló modellek. */
  placeholders(): ModelId[] { return [...this.slots.keys()]; }

  /** A betöltött modellt minden helyére leteszi, és felszabadítja a helyettesítő dobozokat. */
  attach(id: ModelId, model: Object3D): void {
    const { size, front = 0 }: { size: readonly [number, number, number]; front?: number } = MODELS[id];
    const shadow = !SHADOWLESS.includes(id);
    model.traverse((o) => { o.castShadow = shadow; o.receiveShadow = true; });
    const fitted = fitModel(model, size, front);
    for (const { parent, boxes, placeholder, room: own } of this.slots.get(id) ?? []) {
      parent.remove(placeholder);
      placeholder.geometry.dispose();
      (placeholder.material as MeshStandardMaterial).dispose();
      for (const slot of boxes) {
        const copy = placeModel(fitted.clone(), slot), room = own ?? roomOf(slot.box);
        copy.traverse((o) => { if (o instanceof Mesh) o.material = this.materials.copy(room, o.material as Material); });
        parent.add(copy);
      }
    }
    this.slots.delete(id);
  }

  setEnvironment(room: string, map: Texture): void { this.materials.setEnvironment(room, map); }

  private reserve(props: readonly PropBox[], parent: Group, room?: string): void {
    for (const id of new Set(props.map((p) => p.model))) {
      const boxes = props.filter((p) => p.model === id);
      const placeholder = new Mesh(boxesGeometry(boxes.map((p) => p.box)), new MeshStandardMaterial({ color: 0x858585, roughness: 0.85 }));
      placeholder.name = `prop:${id}`;
      placeholder.castShadow = placeholder.receiveShadow = true;
      this.materials.track(room ?? roomOf(boxes[0]!.box), placeholder.material);
      parent.add(placeholder);
      this.slots.set(id, [...this.slots.get(id) ?? [], { parent, boxes, placeholder, ...(room ? { room } : {}) }]);
    }
  }

  /** Leves a tányérokban. A harmadikból már ettek. */
  private addMeals(props: readonly PropBox[]): void {
    const soup = new MeshStandardMaterial({ color: 0x7d1f0a, roughness: 0.12 });
    this.materials.track('living', soup);
    props.filter((p) => p.model === 'plate').forEach(({ box: b }, i) => {
      const radius = i === FOOD.eatenIndex ? FOOD.eatenRadius : FOOD.radius;
      const mesh = new Mesh(new CylinderGeometry(radius, radius * 0.9, FOOD.depth, 28), soup);
      mesh.position.set((b.x0 + b.x1) / 2, b.y0 + (i === FOOD.eatenIndex ? FOOD.eatenLift : FOOD.lift), (b.z0 + b.z1) / 2);
      mesh.receiveShadow = true;
      this.present.add(mesh);
    });
  }

  private addPicture(): Mesh {
    const b = familyPhotoBox();
    const frame = new MeshStandardMaterial({ color: 0x4a4038, roughness: 0.7 });
    this.materials.track('living', frame, this.pictureFace);
    // A −x lap néz a szobába.
    const mesh = new Mesh(new BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0), [frame, this.pictureFace, frame, frame, frame, frame]);
    mesh.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
    this.object.add(mesh);
    return mesh;
  }
}

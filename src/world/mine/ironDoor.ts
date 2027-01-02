import { type BufferGeometry, Matrix4, type Object3D, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DOOR, type DoorDef, MINE as M } from '../../config';
import { bounds, closedYaw, flatten, type Part, split } from '../openings';

/** Egy rész két oldala: a `front` a helyi +Z felé néz. */
export interface Sides { front: BufferGeometry; back: BufferGeometry }

/** Ezek a bejáratok kapják a fémajtót; a beltériek nem. */
export const isEntrance = (d: DoorDef): boolean => d.outside !== undefined;
/** A lap helyi +Z oldala néz-e kifelé. */
export const facesOut = (d: DoorDef): boolean => (d.wall === 'x' ? Math.cos(closedYaw(d)) : Math.sin(closedYaw(d))) * d.outside! > 0;

function sides(parts: readonly Part[]): Sides {
  const halves = parts.map((p) => split(p, (_x, _y, z) => z > 0)), [front, back] = [0, 1].map((side) => {
    const list = halves.flatMap((h) => h[side]!.map((p) => p.geometry)), merged = mergeGeometries(list);
    for (const g of list) g.dispose();
    return merged;
  });
  return { front: front!, back: back! };
}

/** A modell lapja a zsanér körüli helyi térben, mint a `Door` lapja; a tok az ajtónyílás közepéhez képest. A `wall` a fal vastagsága. */
export function ironDoorParts(def: DoorDef, model: Object3D, wall: number): { leaf: Sides; frame: Sides } {
  const all = flatten(model), named = (pattern: RegExp) => all.filter((p) => pattern.test(p.name));
  const panel = named(/^leaf/), frame = named(/^frame/), b = bounds(panel), f = bounds(frame);
  const { thick, reveal, inset } = M.ironDoor, width = def.width - DOOR.gap - 2 * inset, height = def.height - DOOR.gap - inset, sx = width / (b.max.x - b.min.x), sy = height / (b.max.y - b.min.y);
  const cz = (b.min.z + b.max.z) / 2, sz = thick / (b.max.z - b.min.z), depth = (wall + 2 * reveal) / (f.max.z - f.min.z);
  // A modell zsanérja a túlsó szélén van: félfordulattal kerül a helyi origóhoz.
  const turn = new Matrix4().makeRotationY(Math.PI);
  const leafAt = new Matrix4().makeTranslation(inset - DOOR.thickness / 2, 0, 0).scale(at(sx, sy, sz)).multiply(new Matrix4().makeTranslation(b.max.x, -b.min.y, cz)).multiply(turn);
  const frameAt = new Matrix4().makeScale(sx, sy, depth).multiply(new Matrix4().makeTranslation((b.min.x + b.max.x) / 2, -b.min.y, (f.min.z + f.max.z) / 2)).multiply(turn);
  for (const p of [...panel, ...named(/^handle/)]) p.geometry.applyMatrix4(leafAt);
  for (const p of frame) p.geometry.applyMatrix4(frameAt);
  return { leaf: sides([...panel, ...named(/^handle/)]), frame: sides(frame) };
}
const at = (x: number, y: number, z: number) => new Vector3(x, y, z);

import { Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BAKE_BED, FURNITURE, MATTRESS_MODELS, RUG, SURFACES } from '../config';
import { boxesGeometry } from './boxes';
import { decorOccluders } from './decor/layout';
import type { Box } from './layout';
import { propBoxes } from './propLayout';
import type { RoomMaterials } from './RoomMaterials';
import type { Surfaces } from './surfaces';

const { wardrobe: W, nightstand: N, knobRadius } = FURNITURE;
const boxOf = ({ x, z, size: [w, h, d] }: { x: number; z: number; size: readonly [number, number, number] }): Box =>
  ({ x0: x - w / 2, x1: x + w / 2, y0: 0, y1: h, z0: z - d / 2, z1: z + d / 2 });

/** A saját geometriájú bútorok befoglaló doboza, az ütközéshez és a fénytérképhez. */
export const furnitureBoxes = (): { id: 'wardrobe' | 'nightstand'; box: Box }[] =>
  [{ id: 'wardrobe', box: boxOf(W) }, { id: 'nightstand', box: boxOf(N) }];

/** Bútorok a fénytérképhez. Ahol a befoglaló doboz sokkal nagyobb a tárgynál, ott több, kisebb doboz. */
export function bakeOccluders(): Box[] {
  const props = propBoxes().filter((p) => p.solid && p.model !== 'diningChair').flatMap(({ model, box: b }): Box[] => {
    // Az asztalnak csak a lapja van, különben alatta fekete volna a padló.
    if (model === 'diningTable') return [{ ...b, y0: b.y1 - 0.05 }];
    if (model === 'bed') return [
      { ...b, y0: BAKE_BED.under, y1: BAKE_BED.mattress }, { ...b, y0: BAKE_BED.under, z1: b.z0 + BAKE_BED.headboard },
    ];
    // A mosógép nyitott ajtaja nem vet dobozárnyékot.
    if (model === 'washingMachine') return [{ ...b, y0: 0.06, z1: b.z1 - 0.18 }];
    // A mosdó lábon áll, a pereme fölött csak a csap van.
    if (model === 'washbasin') return [{ ...b, x1: b.x1 - 0.08, y0: 0.66, y1: 0.83, z0: b.z0 + 0.04, z1: b.z1 - 0.04 }];
    // A WC ülőkéje fölött csak a keskeny tartály van, a talpa pedig nem ér a falig.
    if (model === 'toilet') return [{ x0: b.x0 + 0.05, x1: b.x1 - 0.2, y0: 0.1, y1: 0.38, z0: b.z0 + 0.1, z1: b.z1 - 0.1 }];
    const y1 = (MATTRESS_MODELS as readonly string[]).includes(model) ? b.y0 + (b.y1 - b.y0) * 0.45 : b.y1;
    return [{ ...b, y0: Math.max(b.y0, 0.06), y1 }];
  });
  return [...props, ...furnitureBoxes().map(({ box }) => ({ ...box, y0: 0.06 })), ...decorOccluders()];
}

/** Ajtólap kerettel és süllyesztett betéttel, a `z` síkon, dél felé nézve. */
function panelDoor(x0: number, x1: number, y0: number, y1: number, z: number, rail: number): Box[] {
  const front = { z0: z, z1: z + 0.022 }, mid = y0 + (y1 - y0) * 0.42;
  return [
    { x0, x1: x0 + rail, y0, y1, ...front }, { x0: x1 - rail, x1, y0, y1, ...front },
    ...[y0, mid - rail / 2, y1 - rail].map((y) => ({ x0: x0 + rail, x1: x1 - rail, y0: y, y1: y + rail, ...front })),
    { x0: x0 + rail, x1: x1 - rail, y0: y0 + rail, y1: y1 - rail, z0: z, z1: z + 0.008 },
  ];
}

/** Festett ruhásszekrény, éjjeliszekrény és szőnyeg a hálóba. */
export function createFurniture(surfaces: Surfaces, materials: RoomMaterials): Group {
  const object = new Group();
  object.name = 'furniture';
  const w = boxOf(W), n = boxOf(N), face = 0.025;
  const gap = 0.004, mid = (w.x0 + w.x1) / 2, inner = { x0: w.x0 + 0.03, x1: w.x1 - 0.03 };
  const doors = { y0: 0.12, y1: w.y1 - 0.1, z: w.z1 - face };
  const wood = surfaces.variant('wood', FURNITURE.tint);
  const shelf = n.y1 - 0.2;
  const boxes: Box[] = [
    { ...inner, y0: 0.08, y1: w.y1 - 0.06, z0: w.z0, z1: w.z1 - face },
    { ...w, y0: w.y1 - 0.06 }, { ...w, y1: 0.1, z1: w.z1 - 0.01 },
    ...panelDoor(inner.x0 + 0.02, mid - gap, doors.y0, doors.y1, doors.z, 0.075),
    ...panelDoor(mid + gap, inner.x1 - 0.02, doors.y0, doors.y1, doors.z, 0.075),
    { ...n, y0: n.y1 - 0.025 }, { x0: n.x0 + 0.02, x1: n.x1 - 0.02, y0: 0.1, y1: n.y1 - 0.025, z0: n.z0, z1: n.z1 - face },
    ...[n.x0 + 0.02, n.x1 - 0.06].flatMap((x) => [n.z0, n.z1 - face - 0.04].map((z) => ({ x0: x, x1: x + 0.04, y0: 0, y1: 0.1, z0: z, z1: z + 0.04 }))),
    { x0: n.x0 + 0.04, x1: n.x1 - 0.04, y0: shelf + 0.01, y1: n.y1 - 0.045, z0: n.z1 - face, z1: n.z1 - 0.008 },
    ...panelDoor(n.x0 + 0.04, n.x1 - 0.04, 0.12, shelf - 0.01, n.z1 - face, 0.045),
  ];
  const nx = (n.x0 + n.x1) / 2;
  const knobs = [[mid - 0.045, 1.05, w.z1], [mid + 0.045, 1.05, w.z1], [nx, (shelf + n.y1 - 0.035) / 2, n.z1], [n.x1 - 0.065, 0.3, n.z1]] as const;
  const brass = new MeshStandardMaterial({ color: 0x8a6a3a, metalness: 0.7, roughness: 0.45 });
  const rugMaterial = surfaces.variant('rug');
  materials.track('bedroom', wood, brass, rugMaterial);

  const [rw, rd] = RUG.size, rug = boxesGeometry([{ x0: RUG.x - rw / 2, x1: RUG.x + rw / 2, y0: 0, y1: RUG.thickness, z0: RUG.z - rd / 2, z1: RUG.z + rd / 2 }]);
  // A szőnyeg mintája egyszer fér ki: a textúra ismétlése 1 / SURFACES.rug.
  const p = rug.getAttribute('position'), uv = rug.getAttribute('uv');
  for (let i = 0; i < p.count; i++) uv.setXY(i, ((p.getX(i) - RUG.x) / rw + 0.5) * SURFACES.rug, ((p.getZ(i) - RUG.z) / rd + 0.5) * SURFACES.rug);

  const add = (mesh: Mesh) => { mesh.castShadow = mesh.receiveShadow = true; object.add(mesh); };
  add(new Mesh(boxesGeometry(boxes), wood));
  add(new Mesh(mergeGeometries(knobs.map(([x, y, z]) => new SphereGeometry(knobRadius, 12, 8).translate(x, y, z))), brass));
  add(new Mesh(rug, rugMaterial));
  return object;
}

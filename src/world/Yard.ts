import { type BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, type MeshStandardMaterial, type Texture } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GROUND, LIGHTMAP, PICKET, STEP, YARD, YARD_OBJECTS } from '../config';
import { boxesGeometry } from './boxes';
import { type Box, yardLayout } from './layout';
import { litByStreet, snowOnTop } from './streetLight';
import type { Surfaces } from './surfaces';
import { fencePosts, fenceSnow, mound, openSnow, shadeByMoon, YARD_BUCKETS, yardObjects } from './yardObjects';

/** A talaj pontjának helye a kinti fénytérképen. Azon túl a széle ismétlődik. */
export function groundUv(x: number, z: number): [number, number] {
  const { bounds: b } = YARD, m = LIGHTMAP.groundMargin;
  return [(x - b.x0 + m) / (b.x1 - b.x0 + 2 * m), 1 - (z - b.z0 + m) / (b.z1 - b.z0 + 2 * m)];
}

/** Egy kerítésszakasz lécekből és két vízszintes tartóból. Az ütközés a tömör dobozzal számol. */
export function pickets(b: Box): Box[] {
  const { width, gap, thickness: t, rail, railHeights } = PICKET;
  const alongX = b.x1 - b.x0 > b.z1 - b.z0;
  const from = alongX ? b.x0 : b.z0, to = alongX ? b.x1 : b.z1, mid = alongX ? (b.z0 + b.z1) / 2 : (b.x0 + b.x1) / 2;
  const part = (a0: number, a1: number, y0: number, y1: number, c0: number, c1: number): Box =>
    (alongX ? { x0: a0, x1: a1, y0, y1, z0: c0, z1: c1 } : { x0: c0, x1: c1, y0, y1, z0: a0, z1: a1 });
  const out = railHeights.map((h) => part(from, to, b.y0 + h, b.y0 + h + rail, mid - t, mid));
  const count = Math.floor((to - from + gap) / (width + gap));
  for (let i = 0; i < count; i++) {
    const a = from + i * (width + gap);
    out.push(part(a, a + width, b.y0, b.y1 - 0.05 * Math.abs(Math.sin(i * 5.3)), mid, mid + t));
  }
  return out;
}

/** Az udvar: hó, kerítés kapunyílással, melléképület, pad, kút. */
export function createYard(surfaces: Surfaces): { object: Group; setLightmap(map: Texture): void } {
  const layout = yardLayout();
  const object = new Group();
  object.name = 'yard';
  /** `near`: a kinti fénytérképnek ezt a pontját kapja a csúcs. Az érintetlen hó alatta van, ezért az alap és a lépcső mellőle vesz mintát. */
  const add = (geometry: BufferGeometry, material: MeshStandardMaterial, near?: (x: number, z: number, nx: number, nz: number) => [number, number]) => {
    if (near) {
      const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal'), uv: number[] = [];
      for (let i = 0; i < p.count; i++) uv.push(...groundUv(...near(p.getX(i), p.getZ(i), n.getX(i), n.getZ(i))));
      geometry.setAttribute('uv1', new Float32BufferAttribute(uv, 2));
      lit.add(material);
    }
    const mesh = new Mesh(geometry, material);
    mesh.receiveShadow = true;
    object.add(mesh);
    return mesh;
  };
  const lit = new Set<MeshStandardMaterial>();
  const snow = surfaces.outdoor('snow'), { step: s } = layout, { slab, nosing, snow: rest, sample } = STEP;
  add(boxesGeometry(layout.ground), snow, (x, z) => [x, z]);
  // A felső, keskeny lap a ház alól vesz mintát, ezért fekete: sötét csík választja el a lábazatot a faltól.
  const plinth = add(boxesGeometry([{ ...layout.plinth, y0: GROUND.level }]), surfaces.outdoor('plaster', GROUND.plinth.color), (x, z, nx, nz) => [x + nx * sample, z + nz * sample]);
  plinth.name = 'plinth';
  // Nélküle a nappali lámpája és a tűz a padló alatt kisütne a hóra.
  plinth.castShadow = true;
  // A felső lapja is árnyékol: az alja egy síkban van a hóval, ott a fény vékony csíkban átcsúszna.
  plinth.material.shadowSide = DoubleSide;
  // A lépcső: kiugró kőlap, a két szélén megmaradt hó.
  const beside = (x: number): [number, number] => [x, s.z1 + sample];
  // A lépcső mögött a lábazat a takart hó helyett a lépcső előttiből vesz mintát.
  const riser = { ...s, x0: s.x0 - sample, x1: s.x1 + sample, y0: GROUND.level, y1: layout.plinth.y1, z1: layout.plinth.z1 + 0.003 };
  add(boxesGeometry([riser, { ...s, y1: s.y1 - slab }, { ...s, y0: s.y1 - slab, x0: s.x0 - nosing, x1: s.x1 + nosing, z1: s.z1 + nosing }]), surfaces.outdoor('plaster', STEP.color), beside).name = 'step';
  add(mergeGeometries([s.x0, s.x1 - rest.width].map((x) => mound({ ...s, x0: x, x1: x + rest.width, y0: s.y1, y1: s.y1 + rest.height }))), snow, beside).name = 'step-snow';
  const fenceWood = surfaces.outdoor('wood', 0x7d6e60);
  fenceWood.vertexColors = true;
  add(shadeByMoon(boxesGeometry(layout.fence.flatMap((f) => [...pickets(f), ...fencePosts(f)]))), fenceWood, openSnow).name = 'fence';
  const { caps, drift } = fenceSnow(layout.fence, pickets);
  add(caps, snow, openSnow).name = 'fence-snow';
  add(drift, snow, (x, z) => [x, z]).name = 'drift';
  const objects = yardObjects();
  for (const id of YARD_BUCKETS) {
    if (id === 'snow') { add(objects.merged(id), snow, openSnow).name = 'yard:snow'; continue; }
    const material = litByStreet(surfaces.outdoor(id), 'street-top', snowOnTop(0.75, 0.95));
    material.vertexColors = true;
    material.name = `yard:${id}`;
    add(shadeByMoon(objects.merged(id)), material, openSnow).name = `yard:${id}`;
  }

  return {
    object,
    setLightmap(map) {
      for (const m of lit) {
        m.lightMap = map;
        m.lightMapIntensity = LIGHTMAP.range * Math.PI * (m === snow ? 1 : m.name === 'plaster' ? STEP.boost : YARD_OBJECTS.moonBoost);
        m.needsUpdate = true;
      }
    },
  };
}

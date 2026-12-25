import { Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, type MeshStandardMaterial, SphereGeometry, type Texture } from 'three';
import { LIGHTMAP, PICKET, YARD } from '../config';
import { boxesGeometry } from './boxes';
import { type Box, yardLayout } from './layout';
import type { Surfaces } from './surfaces';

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
  const out = railHeights.map((h) => part(from, to, h, h + rail, mid - t, mid));
  const count = Math.floor((to - from + gap) / (width + gap));
  for (let i = 0; i < count; i++) {
    const a = from + i * (width + gap);
    out.push(part(a, a + width, 0, b.y1 - 0.05 * Math.abs(Math.sin(i * 5.3)), mid, mid + t));
  }
  return out;
}

/** Az udvar: hó, kerítés kapunyílással, távoli falusi fények. */
export function createYard(surfaces: Surfaces): { object: Group; setLightmap(map: Texture): void } {
  const layout = yardLayout();
  const object = new Group();
  object.name = 'yard';
  const add = (boxes: Parameters<typeof boxesGeometry>[0], material: MeshStandardMaterial) => {
    const mesh = new Mesh(boxesGeometry(boxes), material);
    mesh.receiveShadow = true;
    object.add(mesh);
    return mesh;
  };
  const snow = surfaces.outdoor('snow');
  const ground = add([...layout.ground, ...layout.snowbank], snow).geometry;
  const p = ground.getAttribute('position'), uv: number[] = [];
  for (let i = 0; i < p.count; i++) uv.push(...groundUv(p.getX(i), p.getZ(i)));
  ground.setAttribute('uv1', new Float32BufferAttribute(uv, 2));
  add(layout.fence.flatMap(pickets), surfaces.outdoor('wood', 0x7d6e60));

  const lamp = new SphereGeometry(YARD.villageLightRadius, 8, 6);
  const glow = new MeshBasicMaterial({ color: 0xffc27a, fog: false });
  for (const l of YARD.villageLights) {
    const mesh = new Mesh(lamp, glow);
    mesh.position.set(l.x, l.y, l.z);
    object.add(mesh);
  }
  return {
    object,
    setLightmap(map) {
      snow.lightMap = map;
      snow.lightMapIntensity = LIGHTMAP.range * Math.PI;
      snow.needsUpdate = true;
    },
  };
}

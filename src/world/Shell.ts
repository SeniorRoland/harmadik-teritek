import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, type MeshStandardMaterial, type Side } from 'three';
import { ATTIC, AUDIO, BATH_TILES, HOUSE, LIGHTMAP, ROOMS } from '../config';
import { type Box, cellarDoorway, houseLayout, roomInterior } from './layout';
import { packCharts } from './lightmapUv';
import type { Surfaces } from './surfaces';

interface Face { corners: [number, number, number][]; normal: [number, number, number]; size: [number, number] }

/** A téglatest lapjai kívülről nézve bal alsó, jobb alsó, jobb felső, bal felső sarokkal. */
function faces(b: Box): Face[] {
  const { x0, x1, y0, y1, z0, z1 } = b, w = x1 - x0, h = y1 - y0, d = z1 - z0;
  return [
    { normal: [0, 0, 1], size: [w, h], corners: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]] },
    { normal: [0, 0, -1], size: [w, h], corners: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]] },
    { normal: [1, 0, 0], size: [d, h], corners: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]] },
    { normal: [-1, 0, 0], size: [d, h], corners: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]] },
    { normal: [0, 1, 0], size: [w, d], corners: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]] },
    { normal: [0, -1, 0], size: [w, d], corners: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] },
  ];
}
/** Ami a födémben vagy a föld alatt van, sosem látszik. */
const visible = (f: Face): boolean => f.size[0] > 0.001 && f.size[1] > 0.001
  && !(f.normal[1] === 1 && f.corners[0]![1] >= HOUSE.ceiling) && !(f.normal[1] === -1 && f.corners[0]![1] <= 0);

const AXES = ['x', 'y', 'z'] as const, EPS = 1e-4;
/** A lapból kivágja a dobozba eső részt: `inside` a kivágott darab, `rest` a maradék. */
function cut(f: Face, by: Box): { inside: Face[]; rest: Face[] } {
  const at = AXES.map((_, i) => f.corners.map((c) => c[i]!));
  let b: Box = { x0: Math.min(...at[0]!), x1: Math.max(...at[0]!), y0: Math.min(...at[1]!), y1: Math.max(...at[1]!), z0: Math.min(...at[2]!), z1: Math.max(...at[2]!) };
  const flat = AXES.findIndex((_, i) => f.normal[i] !== 0);
  const as = (part: Box): Face => faces(part).find((g) => g.normal.every((n, i) => n === f.normal[i]))!;
  for (const [i, a] of AXES.entries()) {
    const lo = Math.max(b[`${a}0`], by[`${a}0`]), hi = Math.min(b[`${a}1`], by[`${a}1`]);
    if (i === flat ? hi < lo - EPS : hi < lo + EPS) return { inside: [], rest: [f] };
  }
  const rest: Face[] = [];
  for (const [i, a] of AXES.entries()) {
    if (i === flat) continue;
    const a0 = `${a}0` as const, a1 = `${a}1` as const;
    if (b[a0] < by[a0] - EPS) { rest.push(as({ ...b, [a1]: by[a0] })); b = { ...b, [a0]: by[a0] }; }
    if (b[a1] > by[a1] + EPS) { rest.push(as({ ...b, [a0]: by[a1] })); b = { ...b, [a1]: by[a1] }; }
  }
  return { inside: [as(b)], rest };
}

/** A falak lapjai két anyagra osztva: a fürdőben csempe, máshol vakolat. A válaszfal mögötti sáv kimarad, mert sosem látszik. */
function splitWalls(all: readonly Face[], partition: Box): { plaster: Face[]; tiled: Face[] } {
  const room = roomInterior(BATH_TILES.room), zone = { ...room, y1: BATH_TILES.height };
  const middle = [(room.x0 + room.x1) / 2, 0, (room.z0 + room.z1) / 2];
  const plaster: Face[] = [], tiled: Face[] = [];
  for (const f of all) {
    const inward = f.normal[1] === 0 && f.normal.reduce((sum, n, i) => sum + n * (middle[i]! - f.corners[0]![i]!), 0) > 0;
    const { inside, rest } = inward ? cut(f, zone) : { inside: [], rest: [f] };
    plaster.push(...rest);
    tiled.push(...inside.flatMap((g) => cut(g, partition).rest));
  }
  // A válaszfalnak a keleti falhoz érő vége nem látszik.
  tiled.push(...faces(partition).filter((f) => f.normal[0] !== 1 && f.normal[1] !== -1));
  return { plaster, tiled };
}

function floorBoxes(tiled: boolean): Box[] {
  const { floor } = houseLayout();
  return ROOMS.filter((r) => (AUDIO.tileRooms as readonly string[]).includes(r.id) === tiled).map((r) => ({
    ...floor,
    x0: r.x0 === 0 ? floor.x0 : r.x0, x1: r.x1 === HOUSE.width ? floor.x1 : r.x1,
    z0: r.z0 === 0 ? floor.z0 : r.z0, z1: r.z1 === HOUSE.depth ? floor.z1 : r.z1,
  }));
}

/** A padlásfeljáró nyílása a mennyezetben. A lap a fénytérképen egyben marad, így a nyílástól a sütött kép nem változik. */
const HOLE: Box = { ...ATTIC.hatch, y0: HOUSE.ceiling, y1: ATTIC.rise };
const DOORWAY = cellarDoorway();
/** A pinceajtó mögött a vastag fal két lapja nyílik ki. */
const pierced = (f: Face): Face[] => (f.normal[1] === -1 ? cut(f, HOLE).rest : f.normal[2] !== 0 ? cut(f, DOORWAY).rest : [f]);
/** A pont távolsága a lap első sarkától az egyik éle mentén. */
const along = (p: readonly number[], f: Face, to: 1 | 3): number => {
  const a = f.corners[0]!, b = f.corners[to]!, length = f.size[to === 1 ? 0 : 1];
  return p.reduce((sum, v, i) => sum + (v - a[i]!) * (b[i]! - a[i]!), 0) / length;
};

/** Falak, padló és mennyezet egy közös fénytérképpel (`uv1`), méterben mért textúrával (`uv`). */
export function createShell(surfaces: Surfaces): { meshes: Mesh<BufferGeometry, MeshStandardMaterial>[]; texelsPerMetre: number } {
  const layout = houseLayout();
  const walls = splitWalls([...layout.walls, layout.ceiling].flatMap(faces).filter(visible), layout.partition);
  const parts: { name: string; material: MeshStandardMaterial; faces: Face[]; shadowSide?: Side }[] = [
    // A falak mindkét oldala árnyékol, különben a sarkokban átszivárog a tűz fénye.
    { name: 'walls', material: surfaces.variant('plaster'), faces: walls.plaster, shadowSide: DoubleSide },
    { name: 'wallTiles', material: surfaces.variant('walltile'), faces: walls.tiled, shadowSide: DoubleSide },
    { name: 'floor', material: surfaces.variant('floor'), faces: floorBoxes(false).flatMap(faces).filter((f) => f.normal[1] === 1) },
    { name: 'tiles', material: surfaces.variant('tile'), faces: floorBoxes(true).flatMap(faces).filter((f) => f.normal[1] === 1).flatMap((f) => cut(f, layout.partition).rest) },
  ];
  const { scale, charts } = packCharts(parts.flatMap((p) => p.faces.map((f) => f.size)), LIGHTMAP.size, LIGHTMAP.padding);
  let next = 0;
  const meshes = parts.map(({ name, material, faces: list, shadowSide }) => {
    const position: number[] = [], normal: number[] = [], uv: number[] = [], uv1: number[] = [], index: number[] = [];
    for (const f of list) {
      const chart = charts[next++]!;
      for (const piece of pierced(f)) {
        const first = position.length / 3;
        for (const p of piece.corners) {
          const [x, y, z] = p;
          position.push(x, y, z);
          normal.push(...f.normal);
          uv1.push((chart.x + along(p, f, 1) * scale) / LIGHTMAP.size, (chart.y + along(p, f, 3) * scale) / LIGHTMAP.size);
          if (f.normal[1] !== 0) uv.push(x, -z);
          else if (f.normal[0] !== 0) uv.push(-z * f.normal[0], y);
          else uv.push(x * f.normal[2], y);
        }
        index.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geometry.setAttribute('uv1', new Float32BufferAttribute(uv1, 2));
    geometry.setIndex(index);
    if (shadowSide !== undefined) material.shadowSide = shadowSide;
    const mesh = new Mesh(geometry, material);
    mesh.name = `shell:${name}`;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  });
  return { meshes, texelsPerMetre: scale };
}

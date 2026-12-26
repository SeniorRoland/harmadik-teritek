import { MathUtils } from 'three';
import { DECOR as D } from '../../config';
import type { Box } from '../layout';

interface Against { x: number; z: number; yaw: number; w: number; h: number; d: number }

/** Falhoz tolt tárgy doboza: a hely a hátlapja közepe, a `yaw` negyed fordulat. */
export function againstWall({ x, z, yaw, w, h, d }: Against, y0 = 0): Box {
  const a = MathUtils.degToRad(yaw), s = Math.round(Math.sin(a)), c = Math.round(Math.cos(a));
  const hx = (Math.abs(c) * w) / 2, hz = (Math.abs(s) * w) / 2;
  return {
    x0: x - hx + Math.min(0, s * d), x1: x + hx + Math.max(0, s * d), y0, y1: y0 + h,
    z0: z - hz + Math.min(0, c * d), z1: z + hz + Math.max(0, c * d),
  };
}
const around = (x: number, z: number, r: number, h: number): Box => ({ x0: x - r, x1: x + r, y0: 0, y1: h, z0: z - r, z1: z + r });

/** A fürdő polcának deszkái: az aljuk magassága. */
export function bathShelfBoards(): number[] {
  const { h, base, board, shelves } = D.bathShelf;
  return Array.from({ length: shelves }, (_, i) => base + (i * (h - base - board)) / (shelves - 1));
}

/** Aminek neki lehet menni. */
export function decorSolids(): { id: string; box: Box }[] {
  return [
    ...D.bookcases.map((b) => ({ id: `bookcase:${b.room}`, box: againstWall(b) })),
    { id: 'bench', box: againstWall(D.bench) }, { id: 'kitchenTable', box: againstWall(D.table) }, { id: 'crates', box: againstWall(D.crates) },
    { id: 'phoneShelf', box: againstWall(D.phoneShelf, D.phoneShelf.y) },
    { id: 'bathShelf', box: againstWall(D.bathShelf) }, { id: 'radiator', box: againstWall(D.radiator) }, { id: 'hamper', box: around(D.hamper.x, D.hamper.z, D.hamper.r, D.hamper.h) },
    ...D.plants.filter((p) => p.solid).map((p) => ({ id: `plant:${p.room}`, box: around(p.x, p.z, 0.16, 0.6) })),
    { id: 'tree', box: around(D.tree.x, D.tree.z, D.tree.solid, D.tree.height) },
  ];
}

/** Ugyanezek a fénytérképhez: ami átlátszó vagy alul üres, az kisebb. */
export function decorOccluders(): Box[] {
  const { tree: t, table, bench, boiler: b, hamper } = D;
  const flat = (a: Against): Box => ({ ...againstWall(a), y0: a.h - 0.04 });
  const cone = [0, 1, 2, 3].map((i) => ({ ...around(t.x, t.z, t.radius * (0.72 - i * 0.19), 0), y0: 0.35 + i * 0.42, y1: 0.42 + i * 0.42 }));
  // A fürdő polca nyitott: csak a deszkái vetnek árnyékot, a faltól kicsit elhúzva.
  const shelf = againstWall(D.bathShelf);
  return [
    ...D.bookcases.map((b) => ({ ...againstWall(b), y0: 0.06 })), { ...againstWall(D.crates), y0: 0.03 }, flat(table), flat(bench), ...cone,
    ...bathShelfBoards().map((y) => ({ ...shelf, x0: shelf.x0 + 0.05, y0: y, y1: y + D.bathShelf.board })), { ...around(hamper.x, hamper.z, hamper.r * 0.85, hamper.h), y0: 0.03 },
    againstWall({ ...b, w: b.radius * 1.7, d: b.out + b.radius * 0.85, h: b.h }, b.y),
  ];
}

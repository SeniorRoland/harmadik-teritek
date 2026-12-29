import { ATTIC, BATH_TILES, DOOR, DOORS, GROUND, HOUSE, ROOMS, STEP, STREET, STRUCTURE, TREE, TREES, WINDOWS, YARD, YARD_OBJECTS, CELLAR } from '../config';
import { below, cellarFloor } from './cellarPlan';
import { atMine, mineFloor } from './mine/plan';

/** Tengelypárhuzamos téglatest, méterben. */
export interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }

export interface HouseLayout {
  walls: Box[];
  /** A fürdő félmagas, csempézett fala. */
  partition: Box;
  floor: Box; ceiling: Box; glass: Box[];
}
export interface YardLayout {
  ground: Box[]; fence: Box[];
  /** Lábazat a ház alatt, és a lépcső. */
  plinth: Box; step: Box;
  /** Minden, ami az udvaron és az utcán megállít. */
  barriers: Box[];
}

/** Fal egy tengelyvonalon: `axis` a futásirány, `at` a rá merőleges koordináta. */
interface Wall { axis: 'x' | 'z'; at: number; from: number; to: number }
interface Opening { from: number; to: number; y0: number; y1: number }

const box = (axis: 'x' | 'z', a0: number, a1: number, c0: number, c1: number, y0: number, y1: number): Box =>
  axis === 'x' ? { x0: a0, x1: a1, z0: c0, z1: c1, y0, y1 } : { x0: c0, x1: c1, z0: a0, z1: a1, y0, y1 };

const isOuter = (w: Wall) => w.at === 0 || w.at === (w.axis === 'x' ? HOUSE.depth : HOUSE.width);
const halfThickness = (w: Wall) => (isOuter(w) ? HOUSE.outerWall : HOUSE.innerWall) / 2;

/** A helyiségek éleiből összevont, átfedés nélküli falvonalak. */
function wallLines(): Wall[] {
  const edges: Wall[] = ROOMS.flatMap((r) => [
    { axis: 'x' as const, at: r.z0, from: r.x0, to: r.x1 }, { axis: 'x' as const, at: r.z1, from: r.x0, to: r.x1 },
    { axis: 'z' as const, at: r.x0, from: r.z0, to: r.z1 }, { axis: 'z' as const, at: r.x1, from: r.z0, to: r.z1 },
  ]).sort((a, b) => a.from - b.from);
  const lines: Wall[] = [];
  for (const e of edges) {
    const joined = lines.find((l) => l.axis === e.axis && l.at === e.at && e.from <= l.to);
    if (joined) joined.to = Math.max(joined.to, e.to);
    else lines.push({ ...e });
  }
  return lines;
}

function openingsOf(w: Wall): Opening[] {
  const doors = DOORS.filter((d) => d.id !== 'cellar' && d.wall === w.axis && (w.axis === 'x' ? d.z : d.x) === w.at)
    .map((d) => ({ c: w.axis === 'x' ? d.x : d.z, width: d.width, y0: 0, y1: d.height }));
  const windows = WINDOWS.filter((o) => w.axis === 'x' && o.z === w.at)
    .map((o) => ({ c: o.x, width: o.width, y0: o.sill, y1: o.sill + o.height }));
  return [...doors, ...windows]
    .filter((o) => o.c > w.from && o.c < w.to)
    .map((o) => ({ from: o.c - o.width / 2, to: o.c + o.width / 2, y0: o.y0, y1: o.y1 }))
    .sort((a, b) => a.from - b.from);
}

function wallBoxes(w: Wall): Box[] {
  const t = halfThickness(w);
  const part = (a0: number, a1: number, y0: number, y1: number) => box(w.axis, a0, a1, w.at - t, w.at + t, y0, y1);
  const out: Box[] = [];
  // A végek túlnyúlnak a tengelyen, hogy a sarkok is tömörek legyenek.
  let start = w.from - t;
  for (const o of openingsOf(w)) {
    out.push(part(start, o.from, 0, HOUSE.ceiling), part(o.from, o.to, o.y1, HOUSE.ceiling));
    if (o.y0 > 0) out.push(part(o.from, o.to, 0, o.y0));
    start = o.to;
  }
  out.push(part(start, w.to + t, 0, HOUSE.ceiling));
  return out;
}

/** A pinceajtó nem vág át a külső falon: a fal belső oldalán lévő fülkében áll. */
function carveCellarNiche(walls: Box[]): Box[] {
  const door = DOORS.find((d) => d.id === 'cellar');
  if (!door) return walls;
  const from = door.x - door.width / 2, to = door.x + door.width / 2;
  const back = door.z - DOOR.thickness / 2 - STRUCTURE.nicheClearance;
  return walls.flatMap((w) => {
    if (!(w.z0 < door.z && w.z1 > door.z && w.x0 < from && w.x1 > to && w.y0 === 0)) return [w];
    return [
      { ...w, x1: from }, { ...w, x0: to },
      { ...w, x0: from, x1: to, z1: back },
      { ...w, x0: from, x1: to, z0: back, y0: door.height },
    ];
  });
}

export function houseLayout(): HouseLayout {
  const o = HOUSE.outerWall / 2;
  const slab = (y0: number, y1: number): Box => ({ x0: -o, x1: HOUSE.width + o, z0: -o, z1: HOUSE.depth + o, y0, y1 });
  const g = STRUCTURE.glassThickness / 2;
  return {
    walls: carveCellarNiche(wallLines().flatMap(wallBoxes)),
    partition: BATH_TILES.partition,
    floor: slab(-STRUCTURE.slab, 0),
    ceiling: slab(HOUSE.ceiling, HOUSE.ceiling + STRUCTURE.slab),
    glass: WINDOWS.map((w) => box('x', w.x - w.width / 2, w.x + w.width / 2, w.z - g, w.z + g, w.sill, w.sill + w.height)),
  };
}

/** A pinceajtó nyílása a külső falban. A fénytérkép miatt a falak lapjai tömörek maradnak: a látványból és az ütközésből ez vágja ki. */
export function cellarDoorway(): Box {
  const door = DOORS.find((d) => d.id === 'cellar')!;
  return { x0: door.x - door.width / 2, x1: door.x + door.width / 2, y0: 0, y1: door.height, z0: -HOUSE.outerWall / 2, z1: door.z - DOOR.thickness / 2 - STRUCTURE.nicheClearance };
}
/** A falak az ütközéshez: a pinceajtó mögött szabad az út a lépcsőre. */
export function solidWalls(): Box[] {
  const w = cellarDoorway();
  return houseLayout().walls.map((b) => (b.x0 === w.x0 && b.x1 === w.x1 && b.y0 === 0 && b.z1 === w.z1 ? { ...b, y0: w.y1 } : b));
}

/** Az udvar tárgyai, amelyeknek neki lehet menni. */
export function yardSolids(): { id: string; box: Box }[] {
  const { shed: s, stack, bench, well, block, feeder } = YARD_OBJECTS, y0 = GROUND.level;
  const around = (p: { x: number; z: number }, w: number, d: number, height: number): Box =>
    ({ x0: p.x - w / 2, x1: p.x + w / 2, z0: p.z - d / 2, z1: p.z + d / 2, y0, y1: y0 + height });
  return [
    // A zárt fele, a farakás a nyitott felében, és a szélső fal.
    { id: 'shed', box: { x0: s.x, x1: s.x + s.room + 0.03, z0: s.z, z1: s.z + s.depth, y0, y1: y0 + s.back } },
    { id: 'shed', box: { x0: s.x + s.room, x1: s.x + s.width, z0: s.z, z1: s.z + stack.depth, y0, y1: y0 + s.back } },
    { id: 'shed', box: { x0: s.x + s.width - 0.12, x1: s.x + s.width, z0: s.z, z1: s.z + s.depth, y0, y1: y0 + s.back } },
    // A pad kelet felé néz, ezért a hossza a Z mentén fut.
    { id: 'bench', box: around(bench, bench.depth, bench.length, bench.height) },
    { id: 'well', box: around(well, well.size, well.size, well.post) },
    { id: 'block', box: around(block, block.size, block.size, block.height) },
    { id: 'feeder', box: around(feeder, feeder.size, feeder.size, feeder.height) },
  ];
}

export function yardLayout(): YardLayout {
  const { bounds: b, gate, groundMargin: m } = YARD;
  const o = HOUSE.outerWall / 2, { level } = GROUND, { hut } = CELLAR, p = o + GROUND.plinth.out;
  const ground = (x0: number, x1: number, z0: number, z1: number): Box => ({ x0, x1, z0, z1, y0: level - STRUCTURE.slab, y1: level });
  const barrier = (axis: 'x' | 'z', from: number, to: number, at: number, height: number, thickness: number) =>
    box(axis, from - thickness / 2, to + thickness / 2, at - thickness / 2, at + thickness / 2, level, level + height);
  const fenceLine = (axis: 'x' | 'z', from: number, to: number, at: number) =>
    barrier(axis, from, to, at, YARD.fenceHeight, YARD.fenceThickness);

  const post = YARD.gateWidth / 2 + YARD.fenceThickness / 2;
  const fence = [
    fenceLine('x', b.x0, b.x1, b.z0), fenceLine('z', b.z0, gate.z, b.x0), fenceLine('z', b.z0, gate.z, b.x1),
    fenceLine('x', b.x0, gate.x - post, gate.z), fenceLine('x', gate.x + post, b.x1, gate.z),
  ];
  // Az utca: a szomszédok kerítése, a két végén hófúvás, középen a túrás, amelyen csak a nyílásoknál lehet átmenni.
  const { walk, ridge, ridgeGaps, gapWidth } = STREET, end = ridge.south;
  const cuts = [walk.x0, ...ridgeGaps.flatMap((g) => [g - gapWidth / 2, g + gapWidth / 2]), walk.x1];
  const solid = (x0: number, x1: number, at: number): Box => ({ x0, x1, z0: at - ridge.thickness / 2, z1: at + ridge.thickness / 2, y0: level, y1: level + 1.2 });
  const street = [
    fenceLine('x', walk.x0, b.x0, gate.z), fenceLine('x', b.x1, walk.x1, gate.z),
    ...[walk.x0, walk.x1].map((x) => barrier('z', gate.z, end, x, 1.4, 0.4)),
    solid(walk.x0, walk.x1, ridge.south),
    ...Array.from({ length: cuts.length / 2 }, (_, i) => solid(cuts[2 * i]!, cuts[2 * i + 1]!, ridge.north)),
  ];
  const trunks = TREES.filter((t) => t.x > b.x0 && t.x < b.x1 && t.z > b.z0 && t.z < gate.z).map((t) => {
    const r = TREE.collider * t.scale;
    return { x0: t.x - r, x1: t.x + r, z0: t.z - r, z1: t.z + r, y0: level, y1: level + 2.2 };
  });
  return {
    // A ház alatt nincs talaj, így a padlóval nem esik egy síkba.
    ground: [
      // A pincelejáró helyén nyílás van.
      ground(b.x0 - m, hut.x0, b.z0 - m, -o), ground(hut.x1, b.x1 + m, b.z0 - m, -o), ground(hut.x0, hut.x1, b.z0 - m, hut.z0),
      ground(b.x0 - m, b.x1 + m, HOUSE.depth + o, b.z1 + m),
      ground(b.x0 - m, -o, -o, HOUSE.depth + o), ground(HOUSE.width + o, b.x1 + m, -o, HOUSE.depth + o),
    ],
    plinth: { x0: -p, x1: HOUSE.width + p, z0: -p, z1: HOUSE.depth + p, y0: level - STRUCTURE.slab, y1: -0.004 },
    step: STEP_BOX,
    fence, barriers: [...fence, ...street, ...trunks, ...yardSolids().map((s) => s.box)],
  };
}

const STEP_BOX: Box = {
  x0: STEP.x - STEP.width / 2, x1: STEP.x + STEP.width / 2, y0: GROUND.level - STRUCTURE.slab, y1: GROUND.level / 2,
  z0: HOUSE.depth + HOUSE.outerWall / 2, z1: HOUSE.depth + HOUSE.outerWall / 2 + STEP.depth,
};

/** A járható felület magassága azon a szinten, ahol az `y` van: padló, padlás, pince, lépcső vagy hó. */
export function floorHeight(x: number, z: number, y = 0): number {
  if (atMine(x)) return mineFloor(x, z, y);
  const o = HOUSE.outerWall / 2;
  if (below(x, z, y)) return cellarFloor(x, z);
  if (x >= -o && x <= HOUSE.width + o && z >= -o && z <= HOUSE.depth + o) return y > HOUSE.ceiling ? ATTIC.rise : 0;
  const b = STEP_BOX;
  return x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 ? b.y1 : GROUND.level;
}

/** A helyiség falak közötti tere, a mennyezetig. */
export function roomInterior(id: string): Box {
  const r = ROOMS.find((q) => q.id === id)!, half = (v: number, end: number) => (v === 0 || v === end ? HOUSE.outerWall : HOUSE.innerWall) / 2;
  return {
    x0: r.x0 + half(r.x0, HOUSE.width), x1: r.x1 - half(r.x1, HOUSE.width), y0: 0, y1: HOUSE.ceiling,
    z0: r.z0 + half(r.z0, HOUSE.depth), z1: r.z1 - half(r.z1, HOUSE.depth),
  };
}

/** Bent van-e a pont, és legalább `margin` mélyen a bejárattól. */
export function isInsideHouse(x: number, z: number, margin: number): boolean {
  return x > 0 && x < HOUSE.width && z > 0 && z < HOUSE.depth - margin;
}

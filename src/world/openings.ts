import { Box3, BufferGeometry, Float32BufferAttribute, type Material, Matrix4, Mesh, type Object3D, Vector3 } from 'three';
import { DOOR, DOOR_FRAME, type DoorDef, HOUSE } from '../config';
import { boxesGeometry } from './boxes';
import { roomAt } from './rooms';

export interface Part { name: string; geometry: BufferGeometry; material: Material }

/** A modell hálói közös térben, háromszögenként külön csúcsokkal, hogy szabadon szétválaszthatók legyenek. */
export function flatten(root: Object3D): Part[] {
  root.updateMatrixWorld(true);
  const out: Part[] = [], v = new Vector3();
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const source = o.geometry as BufferGeometry, index = source.index, count = index?.count ?? source.getAttribute('position').count;
    const p = source.getAttribute('position'), n = source.getAttribute('normal'), t = source.getAttribute('uv');
    const position: number[] = [], normal: number[] = [], uv: number[] = [];
    for (let i = 0; i < count; i++) {
      const k = index ? index.getX(i) : i;
      v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld).toArray(position, i * 3);
      v.fromBufferAttribute(n, k).transformDirection(o.matrixWorld).toArray(normal, i * 3);
      uv.push(t ? t.getX(k) : 0, t ? t.getY(k) : 0);
    }
    let name = o.name;
    // A tömörítő a hálót a megnevezett csomópont alá teheti.
    for (let up = o.parent; up; up = up.parent) name += `/${up.name}`;
    out.push({ name, geometry: build(position, normal, uv), material: o.material as Material });
  });
  return out;
}

function build(position: number[], normal: number[], uv: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return g;
}

/** Két részre osztja a háromszögeket a súlypontjuk szerint. Az üres rész kimarad. */
export function split({ name, geometry, material }: Part, belongs: (x: number, y: number, z: number) => boolean): [Part[], Part[]] {
  const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal'), t = geometry.getAttribute('uv');
  const halves = [0, 1].map(() => ({ position: [] as number[], normal: [] as number[], uv: [] as number[] }));
  const mid = (get: (i: number) => number, i: number) => (get(i) + get(i + 1) + get(i + 2)) / 3;
  for (let i = 0; i < p.count; i += 3) {
    const inside = belongs(mid((k) => p.getX(k), i), mid((k) => p.getY(k), i), mid((k) => p.getZ(k), i));
    const h = halves[inside ? 0 : 1]!;
    for (let k = i; k < i + 3; k++) {
      h.position.push(p.getX(k), p.getY(k), p.getZ(k));
      h.normal.push(n.getX(k), n.getY(k), n.getZ(k));
      h.uv.push(t.getX(k), t.getY(k));
    }
  }
  const [a, b] = halves.map((h) => (h.position.length ? [{ name, material, geometry: build(h.position, h.normal, h.uv) }] : []));
  return [a!, b!];
}

/** Másolat a megadott mátrixszal. Tükrözésnél a háromszögek körüljárását is megfordítja. */
function moved({ name, geometry, material }: Part, m: Matrix4): Part {
  const g = geometry.clone().applyMatrix4(m);
  if (m.determinant() < 0) for (const a of Object.values(g.attributes)) {
    for (let i = 0; i < a.count; i += 3) for (let c = 0; c < a.itemSize; c++) {
      const kept = a.getComponent(i + 1, c);
      a.setComponent(i + 1, c, a.getComponent(i + 2, c));
      a.setComponent(i + 2, c, kept);
    }
  }
  return { name, geometry: g, material };
}

export function bounds(parts: readonly Part[]): Box3 {
  const b = new Box3();
  for (const { geometry } of parts) { geometry.computeBoundingBox(); b.union(geometry.boundingBox!); }
  return b;
}

export const isHandle = (p: Part): boolean => /Handle|DOORKNOB/.test(p.name);
export const isOuterDoor = (d: DoorDef): boolean => d.wall === 'x' && (d.z === 0 || d.z === HOUSE.depth);
/** A bejáraté a díszes modell; a hátsó ajtó ugyanolyan, mint a beltériek, csak vastag falban áll. */
export const hasFrontModel = (d: DoorDef): boolean => d.id === 'front';
/** A csukott lap iránya, ahogy a `Door` számolja. */
export const closedYaw = (d: DoorDef): number =>
  (d.wall === 'x' ? (d.hinge === 'min' ? 0 : Math.PI) : d.hinge === 'min' ? -Math.PI / 2 : Math.PI / 2);

/** Itt válik el a tokon a két tér fénye, a tok helyi terében. A beljebb álló lapnál a benti oldalán, hogy a résen át kintről ne látsszon világos csík. */
export const leafPlane = (d: DoorDef): number => {
  if (!d.inset) return 0;
  const yaw = closedYaw(d);
  return (d.inset + DOOR.thickness / 2) * d.swing * Math.round(d.wall === 'x' ? Math.cos(yaw) : Math.sin(yaw));
};

/**
 * Ajtólap és tok a modellből. A lap a zsanér körüli helyi térben van, mint a `Door` lapja;
 * a tok az ajtónyílás közepéhez képest, a csukott lap irányában.
 */
export function doorParts(def: DoorDef, model: Object3D): { leaf: Part[]; frame: Part[] } {
  const all = flatten(model);
  let panel: Part[], frame: Part[];
  const extras = all.filter((p) => !/DOOR_BASE|DoorFrame|Door_MAT/.test(p.name));
  if (hasFrontModel(def)) {
    const { halfWidth, height } = DOOR_FRAME.frontSplit;
    const pieces = all.filter((p) => p.name.includes('DOOR_BASE')).map((p) => split(p, (x, y) => Math.abs(x) < halfWidth && y < height));
    panel = pieces.flatMap(([a]) => a);
    frame = pieces.flatMap(([, b]) => b);
  } else {
    panel = all.filter((p) => p.name.includes('Door_MAT'));
    frame = all.filter((p) => p.name.includes('DoorFrame'));
  }
  const b = bounds(panel), t = DOOR.thickness;
  const width = def.width - DOOR.gap, height = def.height - DOOR.gap;
  const sx = width / (b.max.x - b.min.x), sy = height / (b.max.y - b.min.y), sz = (sx + sy) / 2;
  const cz = (b.min.z + b.max.z) / 2;
  if (hasFrontModel(def)) {
    // A modellnek csak kívül van kilincse, a belső oldalra a tükörképe kerül.
    const mirror = new Matrix4().makeScale(1, 1, -1).setPosition(0, 0, 2 * cz);
    extras.push(...extras.filter(isHandle).map((p) => moved(p, mirror)));
  }
  // A külső ajtó díszes oldala kifelé néz: ha a helyi +Z befelé mutat, tükrözünk.
  const outward = def.z > HOUSE.depth / 2 ? 1 : -1;
  const side = hasFrontModel(def) && Math.cos(closedYaw(def)) * outward < 0 ? -1 : 1;
  const leafMatrix = new Matrix4().makeScale(sx, sy, sz * side).setPosition(-t / 2 - b.min.x * sx, -b.min.y * sy, -cz * sz * side);

  if (hasFrontModel(def)) {
    // A modell tokjának csak az elején van díszléc, a hátoldalára a tükörképe kerül.
    const { min, max } = bounds(frame), mirror = new Matrix4().makeScale(1, 1, -1).setPosition(0, 0, min.z + max.z);
    frame.push(...frame.map((p) => moved(p, mirror)));
  }
  const f = bounds(frame);
  // A pinceajtó fülkében áll: a tok csak a fal síkjáig és egy kicsit azon túl ér.
  const wall = isOuterDoor(def) ? HOUSE.outerWall : HOUSE.innerWall;
  const [z0, z1] = def.id === 'cellar'
    ? [-t, HOUSE.outerWall / 2 - def.z + DOOR_FRAME.reveal] : [-wall / 2 - DOOR_FRAME.reveal, wall / 2 + DOOR_FRAME.reveal];
  const depth = (z1 - z0) / (f.max.z - f.min.z) * side;
  const { overlap, innerTop } = DOOR_FRAME;
  const fx = (def.width - 2 * overlap) / (b.max.x - b.min.x);
  const fy = (def.height - overlap) / ((f.max.y - f.min.y) * (hasFrontModel(def) ? innerTop.front : innerTop.interior));
  const framed = (from: number, to: number, scale: number) => {
    const m = new Matrix4().makeScale(fx, fy, scale)
      .setPosition(-((b.min.x + b.max.x) / 2) * fx, -f.min.y * fy, (from + to) / 2 - ((f.min.z + f.max.z) / 2) * scale);
    return frame.map((p) => moved(p, m));
  };
  // A beltéri tok vékony falhoz való: a vastagban mindkét fal síkjába kerül egy, köztük bélés.
  const thin = HOUSE.innerWall + 2 * DOOR_FRAME.reveal, thinScale = thin / (f.max.z - f.min.z);
  const placed = isOuterDoor(def) && !hasFrontModel(def)
    ? [...framed(z0, z0 + thin, thinScale), ...framed(z1 - thin, z1, thinScale)] : framed(z0, z1, depth);
  if (isOuterDoor(def)) placed.push(lining(def, frame[0]!, z0, z1));
  return { leaf: [...panel, ...extras].map((p) => moved(p, leafMatrix)), frame: placed };
}

/** Bélés a vastag külső falban: a két díszléc közötti deszka, a tok színével. */
function lining(def: DoorDef, { geometry, material }: Part, z0: number, z1: number): Part {
  const half = def.width / 2, { overlap, lining: t, reveal } = DOOR_FRAME, inner = half - overlap, top = def.height - overlap;
  // Az ajtólap síkjában kettéosztva, mert a két fele más tér fényét kapja.
  const plane = leafPlane(def), halves = [[z0 + reveal / 4, plane], [plane, z1 - reveal / 4]] as const;
  const g = boxesGeometry(halves.flatMap(([a, b]) => {
    const board = { y0: 0, y1: top + t, z0: a, z1: b };
    return [{ ...board, x0: -inner - t, x1: -inner }, { ...board, x0: inner, x1: inner + t }, { ...board, x0: -inner, x1: inner, y0: top }];
  })).toNonIndexed();
  const source = geometry.getAttribute('uv'), uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, source.getX(0), source.getY(0));
  return { name: 'lining', geometry: g, material };
}

/** A csukott ajtó helyi +Z és −Z oldalán lévő helyiség. */
export function doorRooms(def: DoorDef): [string, string] {
  const yaw = closedYaw(def), reach = HOUSE.outerWall;
  const at = (s: number) => roomAt(def.x + Math.sin(yaw) * reach * s, def.z + Math.cos(yaw) * reach * s);
  return [at(1), at(-1)];
}

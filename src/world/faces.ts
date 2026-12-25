import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, MathUtils, Mesh, MeshStandardMaterial, type Object3D,
  Raycaster, SphereGeometry, Vector3,
} from 'three';
import { MINERS_PHOTO as P } from '../config';

export interface MinerLook { jacket: number; /** Imre: más haj és bajusz ugyanazon az arcon. */ disguise: boolean; tiltDeg: number; /** Alapból sisakban van. */ helmet?: boolean }

const isHead = (m: Mesh): boolean => /head/.test((m.material as MeshStandardMaterial).name);
const meshes = (root: Object3D): Mesh[] => {
  const out: Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => { if (o instanceof Mesh) out.push(o); });
  return out;
};

/**
 * Bányász a fényképre: az egyik mellszobor feje a másik testén, munkakabátban, sisakkal.
 * A fej hálója és bőre közös a forrással, így Imre arca pontosan Danié (SPEC 8.2). Az eredeti modellek nem változnak.
 */
export function createMiner(face: Object3D, clothes: Object3D, look: MinerLook): Group {
  const miner = new Group(), skull = new Group();
  const copy = (source: Mesh, name: string, into: Group) => {
    const mesh = new Mesh(source.geometry, (source.material as MeshStandardMaterial).clone());
    mesh.name = name;
    source.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
    into.add(mesh);
    return mesh;
  };
  const heads = meshes(face).filter(isHead).map((m) => copy(m, 'head', skull));
  for (const m of meshes(clothes)) if (!isHead(m)) {
    const { material } = copy(m, 'body', miner);
    material.map = null;
    material.color.set(look.jacket);
    material.roughness = 0.95;
  }
  skull.updateMatrixWorld(true);
  if (look.disguise) skull.add(moustache(heads), hair());
  if (look.helmet !== false) skull.add(...helmet());
  miner.add(skull);
  skull.rotation.z = MathUtils.degToRad(look.tiltDeg);
  return miner;
}

/** Az arc felszínére simuló szőrzet: sugarakkal keressük meg a bőrt, a vastagsága középen a legnagyobb. */
function moustache(heads: Mesh[]): Mesh {
  const { y, halfWidth, halfHeight, droop, thickness, columns, rows, color } = P.moustache;
  const ray = new Raycaster(), from = new Vector3(), forward = new Vector3(0, 0, -1);
  return strands('moustache', columns, rows, color, (i, j, strand, out) => {
    const u = (i / columns) * 2 - 1, v = (j / rows) * 2 - 1;
    const px = u * halfWidth, py = y - droop * u * u + v * halfHeight * (1 - 0.6 * u * u) - (v < 0 ? strand * halfHeight * 0.35 : 0);
    ray.set(from.set(px, py, 1), forward);
    const skin = ray.intersectObjects(heads, false)[0]?.point.z ?? 0;
    const thick = thickness * (1 - u ** 4) * Math.sqrt(Math.max(0, 1 - v * v)) * (0.7 + 0.3 * strand);
    out.set(px, py, skin + thick - 0.0004);
  });
}

/** Hosszabb haj a sisak alatt, a két halánték között hátul körbe. */
function hair(): Mesh {
  const { top, bottom, z, radius, openDeg, bulge, columns, rows, color } = P.hair;
  const open = MathUtils.degToRad(openDeg);
  return strands('hair', columns, rows, color, (i, j, strand, out) => {
    const angle = open + (i / columns) * 2 * (Math.PI - open), down = j / rows;
    const wide = 1 + bulge * Math.sin(down * Math.PI * 0.85) + 0.02 * strand;
    // Elöl rövidebb, a tarkó felé hosszabb; az alja egyenetlen.
    const end = MathUtils.lerp(bottom, top, 0.3 * Math.max(0, Math.cos(angle))) - 0.007 * strand;
    out.set(Math.sin(angle) * radius[0] * wide, MathUtils.lerp(top, end, down), z + Math.cos(angle) * radius[1] * wide);
  });
}

/** Rácsfelület szálanként eltérő árnyalattal; a `place` adja a pontok helyét. */
function strands(
  name: string, columns: number, rows: number, color: number,
  place: (column: number, row: number, strand: number, out: Vector3) => void,
): Mesh {
  const position: number[] = [], colors: number[] = [], index: number[] = [], shade = new Color(), point = new Vector3();
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
    const strand = Math.abs(Math.sin(Math.abs(i - columns / 2) * 12.9898) * 43758.5453) % 1;
    place(i, j, strand, point);
    point.toArray(position, position.length);
    shade.set(color).multiplyScalar(0.6 + 0.8 * strand).toArray(colors, colors.length);
    if (i < columns && j < rows) {
      const a = j * (columns + 1) + i, b = a + columns + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: 1, side: DoubleSide }));
  mesh.name = name;
  return mesh;
}

/** Bányászsisak körbefutó peremmel, elöl lámpával. */
function helmet(): Mesh[] {
  const { y, z, radius, brim, tiltDeg, color, lamp } = P.helmet;
  const plastic = new MeshStandardMaterial({ color, roughness: 0.45 });
  const tilt = MathUtils.degToRad(tiltDeg);
  const place = (g: BufferGeometry) => g.rotateX(tilt).translate(0, y, z);
  const shell = new Mesh(place(new SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(...radius)), plastic);
  shell.name = 'helmet';
  const edge = new Mesh(place(new CylinderGeometry(1, 1 + brim.width, 1, 40, 1).scale(radius[0], brim.height, radius[2]).translate(0, 0, brim.width * 0.05)), plastic);
  edge.name = 'brim';
  const head = new CylinderGeometry(lamp.radius, lamp.radius * 0.8, lamp.depth, 24).rotateX(Math.PI / 2).translate(0, lamp.y, radius[2] + lamp.forward);
  const torch = new Mesh(place(head), [
    new MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.5 }), new MeshStandardMaterial({ color: 0xe8e6dc, roughness: 0.15 }), plastic,
  ]);
  torch.name = 'headlamp';
  return [shell, edge, torch];
}

/** A csak a fényképhez kellett modell felszabadítása. A `keep` modellel közös részek megmaradnak. */
export function disposeModel(root: Object3D, keep?: Object3D): void {
  const kept = new Set<unknown>(keep ? meshes(keep).flatMap((m) => [m.geometry, ...texturesOf(m)]) : []);
  for (const m of meshes(root)) {
    if (!kept.has(m.geometry)) m.geometry.dispose();
    for (const t of texturesOf(m)) if (!kept.has(t)) t.dispose();
    for (const material of [m.material].flat()) material.dispose();
  }
}
const texturesOf = (m: Mesh) => ([m.material].flat() as MeshStandardMaterial[]).flatMap((x) => [x.map, x.normalMap, x.roughnessMap, x.metalnessMap].filter((t) => t != null));

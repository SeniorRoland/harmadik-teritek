import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GROUND, PROLOGUE as P } from '../config';
import type { Box } from './layout';
import { NOISE_GLSL } from './noise';
import { seeded } from './random';
import { roadCenter } from './road';
import { Smoke } from './Smoke';
import { litByStreet, snowOnTop } from './streetLight';
import type { Surfaces } from './surfaces';
import { bareTree, spruce, spruceTrunk } from './trees';
import { bumps, coneMaterial, houseMeshes, placeHouses, streetLamps } from './Village';
import { Buckets } from './villageHouse';
import { mound } from './yardObjects';

const { road: R, site: S, stop } = P;
const bell = (d: number, width: number) => Math.exp(-((d / width) ** 2));
const step = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A hó magassága az erdei úton: keréknyomok, túrás a két szélen, emelkedő erdőtalaj, és a hófúvás, amelybe az autó belefut. */
export function siteHeight(x: number, z: number): number {
  const u = z - roadCenter(x), side = Math.abs(u), fine = bumps(x * 2.7, z * 2.7), soft = bumps(x * 0.45 + 3, z * 0.45);
  const wander = 0.1 * (bumps(x * 0.3, 11) - 0.5), beyond = step(R.half + 0.2, R.half + 1.6, side);
  let h = 0.05 + 0.035 * fine * (1 - beyond);
  h -= 0.075 * (bell(u - R.ruts - wander, 0.16) + bell(u + R.ruts - wander, 0.16));
  h += (0.32 * (0.7 + 0.7 * soft) + 0.08 * fine) * bell(side - R.ridge, 0.5);
  h += beyond * (0.2 + 0.35 * soft + 0.06 * fine) + 0.07 * Math.max(0, side - 7) * (0.6 + 0.8 * soft);
  // A hófúvás az autó orra előtt; az út bal szélén el lehet menni mellette.
  const drift = bell(x - stop.x - 2.6 - 0.5 * (soft - 0.5), 1.15) * step(-1.9, -0.7, u) * (1 - step(3, 5, u));
  return Math.max(0.004, h + drift * (0.55 + 0.25 * soft));
}

/** A talaj 25 méteres darabokban, hogy ami a kamera mögött van, ne rajzolódjon ki. */
function groundGeometry(from: number, to: number): BufferGeometry {
  const us: number[] = [], xs: number[] = [], p: number[] = [], uv: number[] = [], worn: number[] = [], index: number[] = [];
  for (let u = -S.half; u <= S.half + 0.01; u += Math.abs(u) < 5 - 1e-6 ? 0.2 : 1) us.push(Math.round(u * 10) / 10);
  const near = to > stop.x - S.segment && from < stop.x + S.segment, n = Math.round((to - from) / (near ? 0.25 : 0.625));
  for (let i = 0; i <= n; i++) xs.push(from + ((to - from) * i) / n);
  xs.forEach((x, i) => us.forEach((u, j) => {
    const z = roadCenter(x) + u, wander = 0.1 * (bumps(x * 0.3, 11) - 0.5);
    p.push(x, siteHeight(x, z), z);
    uv.push(x, -z);
    worn.push(bell(u - R.ruts - wander, 0.17) + bell(u + R.ruts - wander, 0.17));
    if (i < n && j < us.length - 1) { const a = i * us.length + j, b = a + us.length; index.push(a, a + 1, b, a + 1, b + 1, b); }
  }));
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('worn', new Float32BufferAttribute(worn, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A keréknyomban letaposott, szürkés hó, helyenként kilátszik az aszfalt. */
function groundMaterial(surfaces: Surfaces): MeshStandardMaterial {
  const m = litByStreet(surfaces.outdoor('snow'), 'site-ground', /* glsl */ `
    float thin = vnoise(wp.xz * vec2(0.9, 5.0)) * 0.6 + vnoise(wp.xz * 9.0) * 0.4, track = clamp(vWorn, 0.0, 1.0);
    diffuseColor.rgb *= 1.0 - 0.42 * track * (0.5 + thin);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.037, 0.042), track * smoothstep(0.6, 0.78, thin));`, `varying float vWorn;\n${NOISE_GLSL}`);
  const patch = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    patch(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute float worn;\nvarying float vWorn;\nvoid main() {\nvWorn = worn;');
  };
  return m;
}

/** Láthatatlan határok és akadályok a prológus helyszínén: az út két széle, a két vége, az autó és a tábla. */
export function prologueSolids(): Box[] {
  const { area: a } = P, y0 = GROUND.level, y1 = y0 + 1.6, x0 = stop.x - a.west, x1 = stop.x + a.east, z0 = stop.z - a.side, z1 = stop.z + a.side;
  return [
    { x0: x0 - 2, x1: x1 + 2, z0: z0 - 2, z1: z1 + 2, y0: y0 - 0.2, y1: y0 },
    { x0, x1, z0: z0 - 0.4, z1: z0, y0, y1 }, { x0, x1, z0: z1, z1: z1 + 0.4, y0, y1 },
    { x0: x0 - 0.4, x1: x0, z0, z1, y0, y1 }, { x0: x1, x1: x1 + 0.4, z0, z1, y0, y1 },
    { x0: stop.x - 1.95, x1: stop.x + 1.95, z0: stop.z - 0.83, z1: stop.z + 0.83, y0, y1: y0 + 1.46 },
  ];
}

/** Havas erdei út a falu határáig. Csak a prológus alatt látszik. */
export class PrologueSite {
  readonly object = new Group();
  private readonly smokes: Smoke[] = [];
  private readonly cone = coneMaterial();

  constructor(surfaces: Surfaces) {
    this.object.name = 'prologueSite';
    this.object.position.y = GROUND.level;
    this.object.visible = false;
    const ground = groundMaterial(surfaces);
    for (let x = S.x0; x < S.x1; x += S.segment) {
      const mesh = new Mesh(groundGeometry(x, x + S.segment), ground);
      mesh.name = 'road';
      this.object.add(mesh);
    }
    this.forest(surfaces);
    this.posts(surfaces);
    this.sign(surfaces);
    this.object.add(streetLamps(P.lamps, surfaces, this.cone));
    const houses = new Buckets();
    placeHouses(houses, P.houses).forEach((top, i) => {
      if (!top) return;
      const smoke = new Smoke(top, 0.85, 5 + i * 9.1);
      this.smokes.push(smoke);
      this.object.add(smoke.object);
    });
    this.object.add(...houseMeshes(houses, surfaces));
  }

  update(dt: number): void {
    if (!this.object.visible) return;
    for (const s of this.smokes) s.update(dt);
    this.cone.uniforms['time']!.value += dt;
  }

  private forest(surfaces: Surfaces): void {
    const bark = litByStreet(surfaces.outdoor('bark'), 'street-bark', snowOnTop(0.42, 0.85)), snow = surfaces.outdoor('snow');
    const firs = [spruce(11), spruce(12)], trunk = spruceTrunk(), bare = bareTree(5), heap = new CylinderGeometry(0.14, 0.8, 0.24, 14, 2);
    const rnd = seeded(2026), m = new Matrix4(), q = new Quaternion(), at = new Vector3(), size = new Vector3(), up = new Vector3(0, 1, 0);
    for (let x0 = S.x0; x0 < S.x1; x0 += S.segment) {
      const lists: Matrix4[][] = [[], [], [], []], [a, b, bald, all] = lists as [Matrix4[], Matrix4[], Matrix4[], Matrix4[]];
      for (let i = 0; i < S.trees; i++) {
        // Az út mentén sűrűbb, hogy fal legyen belőle; ahol Dani gyalog jár, az ágak nem lógnak be, a falunál az első sorok hiányoznak.
        const x = x0 + ((i + rnd()) / S.trees) * S.segment, side = i % 2 ? 1 : -1, off = S.treesFrom + rnd() ** 1.6 * 19 + (x > stop.x + 14 ? 17 : x > stop.x - P.area.west - 3 ? S.clearing : 0);
        const z = roadCenter(x) + side * off, scale = 0.7 + rnd() * 0.75, leafless = i % 9 === 4;
        m.compose(at.set(x, siteHeight(x, z) - 0.06, z), q.setFromAxisAngle(up, rnd() * 6.28), size.setScalar(leafless ? scale * 0.95 : scale));
        (leafless ? bald : rnd() < 0.5 ? a : b).push(m.clone());
        all.push(m.clone());
      }
      const grow = (geometry: BufferGeometry, material: MeshStandardMaterial, list: Matrix4[], name: string) => {
        if (list.length === 0) return;
        const mesh = new InstancedMesh(geometry, material, list.length);
        list.forEach((t, i) => mesh.setMatrixAt(i, t));
        mesh.name = name;
        this.object.add(mesh);
      };
      grow(firs[0]!, surfaces.needles, a, 'site:spruce');
      grow(firs[1]!, surfaces.needles, b, 'site:spruce');
      grow(trunk, bark, [...a, ...b], 'site:trunk');
      grow(bare, bark, bald, 'site:bare');
      grow(heap, snow, all, 'site:heap');
    }
  }

  /** Hókarók az út szélén, piros csíkkal: ezek villannak fel a fényszóróban. */
  private posts(surfaces: Surfaces): void {
    const pole = new CylinderGeometry(0.035, 0.035, 1.25, 7).translate(0, 0.62, 0), band = new CylinderGeometry(0.038, 0.038, 0.16, 7).translate(0, 1.02, 0);
    const spots: [number, number][] = [];
    for (let x = S.x0 + 6; x < stop.x + 4; x += 12.5) for (const s of [-1, 1]) spots.push([x, roadCenter(x) + s * (R.ridge + 0.35)]);
    const m = new Matrix4();
    for (const [geometry, color, name] of [[pole, 0xd8d4c8, 'pole'], [band, 0xb01812, 'band']] as const) {
      const material = surfaces.paint(new MeshStandardMaterial({ color, roughness: 0.6, name: `post-${name}` }));
      const mesh = new InstancedMesh(geometry, material, spots.length);
      spots.forEach(([x, z], i) => mesh.setMatrixAt(i, m.makeTranslation(x, siteHeight(x, z) - 0.1, z)));
      mesh.name = `site:${name}`;
      this.object.add(mesh);
    }
  }

  /** Helységnévtábla: a nevét rátapadt hó takarja. */
  private sign(surfaces: Surfaces): void {
    const { x, z } = P.sign, y = siteHeight(x, z);
    const metal = surfaces.paint(new MeshStandardMaterial({ color: 0x6b6d6e, roughness: 0.6, metalness: 0.3, name: 'sign-metal' }));
    const face = surfaces.paint(new MeshStandardMaterial({ color: 0xd9d7cf, roughness: 0.5, name: 'sign-face' }));
    const posts = mergeGeometries([-0.5, 0.5].map((s) => new CylinderGeometry(0.03, 0.03, 2.3, 8).translate(x, y + 1.05, z + s)));
    // Fekete keret, benne világos lap, rajta hókupacok.
    const frame = surfaces.paint(new MeshStandardMaterial({ color: 0x121212, roughness: 0.6, name: 'sign-frame' }));
    this.object.add(new Mesh(posts, metal), new Mesh(new BoxGeometry(0.03, 0.62, 1.5).translate(x, y + 1.95, z), frame), new Mesh(new BoxGeometry(0.036, 0.54, 1.42).translate(x, y + 1.95, z), face));
    const rnd = seeded(8), crust = Array.from({ length: 11 }, (_, i) => {
      const w = 0.32 + rnd() * 0.35, h = 0.2 + rnd() * 0.2, dz = -0.62 + (i / 10) * 1.24, dy = (rnd() - 0.5) * 0.24;
      return mound({ x0: -w / 2, x1: w / 2, y0: 0, y1: 0.05, z0: -h / 2, z1: h / 2 }, 2, 8).rotateX(Math.PI / 2).rotateZ(rnd() * 0.6).rotateY(-Math.PI / 2).translate(x - 0.018, y + 1.95 + dy, z + dz);
    });
    const cap = mound({ x0: x - 0.06, x1: x + 0.06, y0: y + 2.25, y1: y + 2.36, z0: z - 0.76, z1: z + 0.76 }, 4, 10);
    const snow = surfaces.outdoor('snow');
    this.object.add(new Mesh(mergeGeometries([...crust, cap]), snow));
  }
}

import {
  AdditiveBlending, BoxGeometry, BufferGeometry, type BufferGeometry as Geometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, type MeshStandardMaterial, PlaneGeometry, Quaternion, ShaderMaterial, TubeGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FOG, GROUND, HOUSE, STREET as S, STREET_LAMP as L, STREET_LAMPS, TREE, TREES, VILLAGE as V, type VillageHouse, VILLAGE_HOUSES, YARD } from '../config';
import { OUTDOOR_FADE_GLSL } from '../render/atmosphere';
import { NOISE_GLSL } from './noise';
import { Smoke } from './Smoke';
import { lampHead, litByStreet, snowOnTop } from './streetLight';
import type { Surfaces } from './surfaces';
import { bareTree, spruce, spruceTrunk } from './trees';
import { Buckets, type BucketId, buildHouse } from './villageHouse';
import { pickets } from './Yard';

/** Simított értékzaj a talajhoz, 0..1. */
export function bumps(x: number, z: number): number {
  const at = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}
const bell = (d: number, width: number) => Math.exp(-((d / width) ** 2));
const step = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Az utca havának magassága: letaposott járda, túrás, keréknyomok, az utca két végén hófúvás. */
export function streetHeight(x: number, z: number): number {
  const fine = bumps(x * 3.1, z * 3.1), soft = bumps(x * 0.9 + 7, z * 0.9), { road, ridge, sidewalk, drift, walk } = S;
  const edge = step(S.extent.z0, S.extent.z0 + 0.35, z);
  const gap = Math.max(...S.ridgeGaps.map((g) => 1 - step(S.gapWidth / 2 - 0.35, S.gapWidth / 2 + 0.25, Math.abs(x - g))));
  const wander = 0.12 * (bumps(x * 0.35, 3) - 0.5);
  let h = 0.018 + 0.02 * fine;
  h += (ridge.height * (0.65 + 0.7 * soft) + 0.09 * fine) * (1 - gap) * bell(z - ridge.north - wander, ridge.width);
  h += (ridge.height * (0.75 + 0.7 * bumps(x, 20)) + 0.1 * fine) * bell(z - ridge.south - wander, ridge.width * 1.1);
  if (z > road.z0 - 0.3 && z < road.z1) {
    h += 0.045 * step(road.z0 - 0.3, road.z0 + 0.4, z) * (1 - step(road.z1 - 0.4, road.z1, z));
    for (const r of road.ruts) h -= 0.05 * bell(z - r - wander, 0.17);
  }
  if (z > ridge.south) h += (0.14 + 0.13 * soft) * step(ridge.south, ridge.south + 1.2, z);
  if (z < sidewalk.z0) h += 0.03 * fine;
  const inRoad = 1 - step(ridge.south + 0.6, ridge.south + 2, z);
  for (const end of [walk.x0 - 0.5, walk.x1 + 0.5]) h += drift.height * (0.7 + 0.5 * soft) * bell(x - end - 0.8 * (bumps(z * 0.7, 5) - 0.5), drift.width) * inRoad;
  return Math.max(0.004, h) * edge + 0.004;
}

/** Az utca felülete. A `ground` csúcsadat: a járda és a keréknyom kilátszó burkolata. */
function streetGeometry(): BufferGeometry {
  const { x0, x1, z0, z1 } = S.extent, near = S.ridge.south + 2;
  const zs: number[] = [], xs: number[] = [];
  for (let z = z0; z < near; z += S.cell * 0.75) zs.push(z);
  for (let z = near; z < z1 + 2; z += 2) zs.push(z);
  for (let x = x0; x <= x1; x += x > S.walk.x0 - 6 && x < S.walk.x1 + 6 ? S.cell * 1.5 : 1) xs.push(x);
  const p: number[] = [], uv: number[] = [], ground: number[] = [], index: number[] = [];
  zs.forEach((z, j) => xs.forEach((x, i) => {
    p.push(x, streetHeight(x, z), z);
    uv.push(x, -z);
    const { sidewalk: w, road } = S;
    ground.push(step(w.z0 - 0.1, w.z0 + 0.5, z) * (1 - step(w.z1 - 0.5, w.z1, z)), Math.max(...road.ruts.map((r) => bell(z - r - 0.12 * (bumps(x * 0.35, 3) - 0.5), 0.2))));
    if (i < xs.length - 1 && j < zs.length - 1) {
      const a = j * xs.length + i, b = a + xs.length;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }));
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('ground', new Float32BufferAttribute(ground, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Járdalapok és aszfalt a hó alól: ahol a hó mintája vékonyabb, ott látszik ki. */
function streetMaterial(surfaces: Surfaces): MeshStandardMaterial {
  const m = litByStreet(surfaces.outdoor('snow'), 'street-ground', /* glsl */ `
    float thin = vnoise(wp.xz * 1.7) * 0.5 + vnoise(wp.xz * 6.0) * 0.32 + vnoise(wp.xz * 21.0) * 0.18;
    vec2 slab = abs(fract(vec2(wp.x / 0.5, (wp.z - ${S.sidewalk.z0.toFixed(2)}) / 0.5)) - 0.5);
    float joint = smoothstep(0.47, 0.485, max(slab.x, slab.y));
    float grit = 0.75 + 0.5 * vnoise(wp.xz * 60.0);
    vec3 concrete = vec3(0.115, 0.113, 0.108) * grit * (0.8 + 0.4 * hash(floor(wp.xz / 0.5))) * (1.0 - 0.7 * joint);
    vec3 asphalt = vec3(0.032, 0.034, 0.038) * grit;
    float walked = vGround.x * smoothstep(0.4, 0.66, thin * (0.55 + 0.6 * vGround.x)), worn = vGround.y * smoothstep(0.3, 0.6, thin + 0.25 * vGround.y);
    diffuseColor.rgb *= 1.0 - 0.28 * max(vGround.x * (0.4 + thin), vGround.y);
    diffuseColor.rgb = mix(mix(diffuseColor.rgb, concrete, walked), asphalt, worn);
    roughnessFactor = mix(roughnessFactor, 0.55, max(walked, worn));`, `varying vec2 vGround;\n${NOISE_GLSL}`);
  const patch = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    patch(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute vec2 ground;\nvarying vec2 vGround;\nvoid main() {\nvGround = ground;');
  };
  return m;
}

/** Az ablakok belülről világítanak: függöny, bútorok árnya, az egyikben karácsonyfa színes égőkkel. */
const glassMaterial = () => new ShaderMaterial({
  uniforms: { fogColor: { value: new Color(FOG.color) } },
  vertexShader: 'attribute vec3 look; varying vec2 vUv; varying vec3 vLook, vWorld; void main() { vUv = uv; vLook = look; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform vec3 fogColor;
    varying vec2 vUv;
    varying vec3 vLook, vWorld;
    ${NOISE_GLSL}
    ${OUTDOOR_FADE_GLSL}
    void main() {
      float id = vLook.y * 91.0, x = vUv.x, y = vUv.y;
      vec3 warm = mix(vec3(1.0, 0.52, 0.2), vec3(1.0, 0.68, 0.36), vLook.y);
      // A lámpa a szoba közepén, felül: odébb sötétebb.
      float lamp = exp(-3.0 * length(vec2(x - 0.35 - 0.3 * vLook.y, (y - 0.8) * 0.8)));
      vec3 c = warm * (0.16 + 1.25 * lamp);
      float gap = 0.13 + 0.12 * y * y + 0.1 * vLook.y, side = min(x, 1.0 - x);
      float cloth = 1.0 - smoothstep(gap, gap + 0.02, side), fold = 0.6 + 0.4 * sin(side * 95.0 + sin(y * 5.0 + id) * 1.4);
      c = mix(c, warm * vec3(0.95, 0.75, 0.55) * (0.24 + 0.4 * lamp) * fold, cloth);
      float lace = step(y, 0.42) * (0.75 + 0.25 * sin(x * 190.0) * sin(y * 150.0));
      c = mix(c, warm * (0.35 + 0.45 * lamp) * lace, step(y, 0.42) * 0.55 * (1.0 - vLook.z));
      float inside = smoothstep(0.0, 0.03, (0.86 - y) * 0.42 - abs(x - 0.5) + 0.025 * abs(fract(y * 7.0) - 0.5)) * step(0.1, y) * vLook.z;
      vec2 cell = vec2(x * 13.0, y * 15.0);
      float bulb = (1.0 - smoothstep(0.12, 0.32, length(fract(cell) - 0.5 + 0.3 * (vec2(hash(floor(cell)), hash(floor(cell) + 9.0)) - 0.5)))) * step(0.45, hash(floor(cell) + 3.0));
      vec3 hue = 0.5 + 0.5 * cos(6.2832 * (hash(floor(cell) + 5.0) + vec3(0.0, 0.33, 0.67)));
      c = mix(c, vec3(0.012, 0.03, 0.016) + hue * bulb * 1.6, inside);
      // Sötét ablak: az ég halvány tükörképe, a szélén jég.
      vec3 dark = vec3(0.012, 0.016, 0.025) * (0.6 + 1.1 * y) + 0.03 * (1.0 - smoothstep(0.0, 0.14, min(side, min(y, 1.0 - y)) + 0.08 * fbm(vUv * 9.0 + id)));
      c = mix(dark, c * ${V.glow.toFixed(2)}, vLook.x);
      gl_FragColor = vec4(mix(fogColor, c, outdoorFade(vWorld)), 1.0);
    }`,
});

/** Fényudvar a ködben, a néző felé forduló lapon, és halvány kúp a lámpa alatt. */
const haloMaterial = () => new ShaderMaterial({
  uniforms: { color: { value: new Color(L.color) } },
  vertexShader: /* glsl */ `
    varying vec2 vUv; varying float vFade;
    ${OUTDOOR_FADE_GLSL}
    void main() {
      vUv = uv * 2.0 - 1.0;
      vec4 center = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      vFade = outdoorFade(center.xyz);
      vec4 view = viewMatrix * center;
      // Kicsit a néző felé húzva, hogy a búra ne vágja ketté.
      view.xyz *= 1.0 - 0.4 / length(view.xyz);
      gl_Position = projectionMatrix * (view + vec4(position.xy * ${L.halo.size.toFixed(2)}, 0.0, 0.0));
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color; varying vec2 vUv; varying float vFade;
    void main() {
      float d = length(vUv), a = max(0.0, 1.0 - d);
      gl_FragColor = vec4(color * (${L.halo.strength.toFixed(3)} * a * a * a + 1.1 * exp(-d * 34.0)) * (0.35 + 0.65 * vFade), 1.0);
    }`,
  transparent: true, blending: AdditiveBlending, depthWrite: false,
});
export const coneMaterial = () => new ShaderMaterial({
  uniforms: { color: { value: new Color(L.color) }, time: { value: 0 } },
  vertexShader: `varying vec3 vNormal, vWorld; varying float vDown;
    void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vWorld = w.xyz; vNormal = normal; vDown = 1.0 - uv.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color; uniform float time; varying vec3 vNormal, vWorld; varying float vDown;
    ${NOISE_GLSL}
    ${OUTDOOR_FADE_GLSL}
    void main() {
      float edge = abs(dot(normalize(vNormal), normalize(cameraPosition - vWorld)));
      float near = smoothstep(0.5, 4.0, distance(cameraPosition, vWorld));
      float a = pow(edge, 2.2) * pow(1.0 - vDown, 1.4) * near * (0.6 + 0.8 * fbm(vWorld.xy * 0.8 + vec2(time * 0.18, time * 0.05)));
      gl_FragColor = vec4(color * a * ${L.cone.strength.toFixed(3)} * outdoorFade(vWorld), 1.0);
    }`,
  transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
});

/** Lámpasor: oszlopok, vezetékek, égők, fényudvar és fénykúp. */
export function streetLamps(lamps: readonly { x: number; z: number }[], surfaces: Surfaces, cone: ShaderMaterial): Group {
  const object = new Group();
  const add = (geometry: Geometry, material: MeshStandardMaterial | MeshBasicMaterial, name: string) => { const mesh = new Mesh(geometry, material); mesh.name = name; object.add(mesh); };
  const parts: Geometry[] = [], cap = new Vector3(), next = new Vector3();
  for (const l of lamps) {
    parts.push(
      new CylinderGeometry(L.radius * 0.6, L.radius, L.pole, 10).translate(l.x, L.pole / 2, l.z),
      new CylinderGeometry(0.03, 0.03, L.arm, 8).rotateX(Math.PI / 2).translate(l.x, L.height + 0.16, l.z + L.arm / 2),
      new CylinderGeometry(0.02, 0.02, 0.85, 6).rotateX(Math.PI / 4).translate(l.x, L.height - 0.12, l.z + 0.32),
      new CylinderGeometry(0.06, 0.24, 0.17, 18, 1, false).translate(l.x, L.height + 0.12, l.z + L.arm),
      new BoxGeometry(1.2, 0.08, 0.08).translate(l.x, L.pole - 0.3, l.z),
    );
    for (const x of [-0.5, 0.5]) parts.push(new CylinderGeometry(0.03, 0.045, 0.12, 8).translate(l.x + x, L.pole - 0.2, l.z));
  }
  const metal = litByStreet(surfaces.outdoor('plaster', 0x6d6f70), 'street-top', snowOnTop(0.75, 0.95));
  add(mergeGeometries(parts.map((g) => g.toNonIndexed())), metal, 'poles');

  // Belógó vezetékek az oszlopok között.
  const cables = lamps.slice(1).flatMap((l, i) => [-0.5, 0.5].map((side) => {
    const a = lamps[i]!, y = L.pole - 0.13;
    cap.set(a.x + side, y, a.z); next.set(l.x + side, y, l.z);
    const points = Array.from({ length: 9 }, (_, k) => new Vector3().lerpVectors(cap, next, k / 8).setY(y - L.cable.sag * 4 * (k / 8) * (1 - k / 8)));
    return new TubeGeometry(new CatmullRomCurve3(points), 14, L.cable.radius, 4);
  }));
  add(mergeGeometries(cables), new MeshBasicMaterial({ color: 0x07080a }), 'cables');

  const m = new Matrix4(), heads = lamps.map(lampHead);
  const spread = (geometry: Geometry, material: ShaderMaterial | MeshBasicMaterial, name: string) => {
    const mesh = new InstancedMesh(geometry, material, heads.length);
    heads.forEach((p, i) => mesh.setMatrixAt(i, m.makeTranslation(p.x, L.height, p.z)));
    mesh.name = name;
    mesh.frustumCulled = false;
    object.add(mesh);
  };
  spread(new CylinderGeometry(0.2, 0.17, 0.05, 18), new MeshBasicMaterial({ color: new Color(L.color).multiplyScalar(5) }), 'bulbs');
  spread(new CylinderGeometry(0.16, L.cone.radius, L.height, 36, 6, true).translate(0, -L.height / 2, 0), cone, 'cones');
  spread(new PlaneGeometry(1, 1), haloMaterial(), 'halos');
  return object;
}

/** Házak egyetlen vödörben, a kéményeik tetejével együtt. */
export function placeHouses(b: Buckets, houses: readonly VillageHouse[]): (Vector3 | undefined)[] {
  const tops = houses.map((h, i) => {
    b.place.makeRotationY(h.side === 'south' ? Math.PI : 0).setPosition(h.x, 0, h.z);
    const top = new Vector3().copy(buildHouse(b, h, i + 1)).applyMatrix4(b.place);
    return h.smoke ? top : undefined;
  });
  b.place.identity();
  return tops;
}

/** A vödrök hálói a kinti anyagokkal. */
export function houseMeshes(b: Buckets, surfaces: Surfaces): Mesh[] {
  const mesh = (id: BucketId | 'glass', material: ShaderMaterial | MeshStandardMaterial) => { const m = new Mesh(b.merged(id), material); m.name = `houses:${id}`; return m; };
  return [...(['plaster', 'wood', 'snow', 'brick'] as BucketId[]).map((id) => {
    const material = surfaces.outdoor(id);
    material.vertexColors = true;
    if (id !== 'snow') litByStreet(material, 'street-top', snowOnTop(0.75, 0.95));
    return mesh(id, material);
  }), mesh('glass', glassMaterial())];
}

const UP = new Vector3(0, 1, 0);

/** A falu a ház körül: utca, járda, közvilágítás, szomszéd házak, kerítések, fák. Csak látvány; az ütközés a `yardLayout`-ban van. */
export class Village {
  readonly object = new Group();
  private readonly backyard = new Group();
  private readonly smokes: Smoke[] = [];
  private readonly cone = coneMaterial();

  constructor(private readonly surfaces: Surfaces) {
    this.object.name = 'village';
    this.object.position.y = GROUND.level;
    this.add(streetGeometry(), streetMaterial(surfaces), 'street');
    this.houses();
    this.object.add(streetLamps(STREET_LAMPS, surfaces, this.cone));
    this.trees();
  }

  /** `indoors`: az ablakok délre néznek, a ház mögötti fák bentről nem látszanak. */
  update(dt: number, indoors: boolean): void {
    this.backyard.visible = !indoors;
    for (const s of this.smokes) s.update(dt);
    this.cone.uniforms['time']!.value += dt;
  }

  private add(geometry: Geometry, material: ShaderMaterial | MeshStandardMaterial | MeshBasicMaterial, name: string): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    this.object.add(mesh);
    return mesh;
  }

  private houses(): void {
    const b = new Buckets();
    placeHouses(b, VILLAGE_HOUSES).forEach((top, i) => {
      if (!top) return;
      const smoke = new Smoke(top, V.smoke.scale, i * 13.7);
      this.smokes.push(smoke);
      this.object.add(smoke.object);
    });
    this.fences(b);
    this.object.add(...houseMeshes(b, this.surfaces));
  }

  /** Léckerítés a szomszédok előtt, alacsony lábazattal, a tetején hóval; a házaknál csukott kapu. */
  private fences(b: Buckets): void {
    const t = YARD.fenceThickness / 2, { bounds, gate } = YARD, { extent, southFence } = S;
    const lines: [number, number, number, number][] = [
      [extent.x0 + 6, bounds.x0 - 0.1, gate.z, 0x6f6455], [bounds.x1 + 0.1, extent.x1 - 6, gate.z, 0x57614f], [extent.x0 + 6, extent.x1 - 6, southFence, 0x74695b],
    ];
    for (const [x0, x1, z, color] of lines) {
      b.box('wood', pickets({ x0, x1, z0: z - t, z1: z + t, y0: 0, y1: 1.2 }), color);
      b.box('plaster', [{ x0, x1, y0: 0, y1: 0.26, z0: z - 0.1, z1: z + 0.1 }], 0x86837b);
      b.box('snow', [{ x0, x1, y0: 0.26, y1: 0.32, z0: z - 0.09, z1: z + 0.09 }]);
      for (let x = x0; x < x1; x += 2.6) {
        b.box('wood', [{ x0: x - 0.07, x1: x + 0.07, y0: 0, y1: 1.36, z0: z - 0.07, z1: z + 0.07 }], color);
        b.box('snow', [{ x0: x - 0.075, x1: x + 0.075, y0: 1.36, y1: 1.45, z0: z - 0.075, z1: z + 0.075 }]);
      }
    }
  }

  private trees(): void {
    const bark = litByStreet(this.surfaces.outdoor('bark'), 'street-bark', snowOnTop(0.42, 0.85));
    const { needles } = this.surfaces;
    this.backyard.name = 'backyard';
    this.object.add(this.backyard);
    // Tájanként külön háló, hogy a kamera mögötti fák ne kerüljenek kirajzolásra.
    const place = (geometry: Geometry, material: MeshStandardMaterial, all: typeof TREES, name: string) => {
      grow(geometry, material, all.filter((t) => t.z < HOUSE.depth), name, this.backyard);
      grow(geometry, material, all.filter((t) => t.z >= HOUSE.depth && t.z < S.southFence), name, this.object);
      grow(geometry, material, all.filter((t) => t.z >= S.southFence), name, this.object);
    };
    const grow = (geometry: Geometry, material: MeshStandardMaterial, list: typeof TREES, name: string, parent: Group) => {
      if (list.length === 0) return;
      const mesh = new InstancedMesh(geometry, material, list.length), m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3();
      list.forEach((t, i) => mesh.setMatrixAt(i, m.compose(p.set(t.x, 0, t.z), q.setFromAxisAngle(UP, t.x * 1.7 + t.z), s.setScalar(t.scale))));
      mesh.name = name;
      parent.add(mesh);
    };
    const bare = TREES.filter((t) => t.kind === 'bare'), firs = TREES.filter((t) => t.kind === 'spruce');
    for (let v = 0; v < TREE.bare.variants; v++) place(bareTree(v + 1), bark, bare.filter((_, i) => i % TREE.bare.variants === v), `bare:${v}`);
    for (let v = 0; v < TREE.spruce.variants; v++) place(spruce(v + 1), needles, firs.filter((_, i) => i % TREE.spruce.variants === v), `spruce:${v}`);
    place(spruceTrunk(), bark, firs, 'spruce:trunk');
    // Kis hóbucka minden törzs tövében.
    const mound = new CylinderGeometry(0.14, 0.75, 0.2, 18, 3);
    place(mound, litByStreet(this.surfaces.outdoor('snow'), 'street'), TREES, 'mounds');
  }
}

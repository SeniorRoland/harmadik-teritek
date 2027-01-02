import { BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, type Object3D, ShaderMaterial } from 'three';
import { ATTIC, BLAZE, CHAPTER5 } from '../config';
import { CapsuleCollider } from '../player/CapsuleCollider';
import { RESCUED, type Rescued } from '../story/chapter5/types';
import type { Attic } from './Attic';
import { loft } from './atticLayout';
import { boxesGeometry } from './boxes';
import { LoftKit } from './decor/LoftKit';
import { type FireUniforms, SMOKY_GLSL, smokyUniform } from './Fire';
import type { Box } from './layout';
import { NOISE_GLSL } from './noise';

const C = CHAPTER5.collapse, MERGED = /^attic:(timber|linen|iron|card|leather|gloss|rug|planks)$/;
type Rect = readonly [number, number, number, number];
interface Zone { readonly hole: Rect; readonly cut: Rect; readonly kinds?: readonly string[] }
export const zoneOf = (id: Rescued): Zone => C.zones[id];

/** Ahová a beszakadás után nem lehet lépni: a lyuk, egy kis ráhagyással. */
export const holeBox = (id: Rescued): Box => { const [x0, x1, z0, z1] = zoneOf(id).hole, m = C.margin; return loft({ x0: x0 - m, x1: x1 + m, z0: z0 - m, z1: z1 + m, y0: 0, y1: C.wall }); };

interface Fall { id: Rescued; index: number; pit: Mesh<BufferGeometry, ShaderMaterial>; furniture: Group; leaves: Group[] }

/**
 * A padlás födéme beszakad a két ott hagyott tárgy alatt (SPEC-5 8.3). A bútorok a közös hálókból a beszakadáskor válnak ki, és a fejezet végén
 * kerülnek vissza: addig egyetlen rajzolásban maradnak.
 */
export class Collapse {
  /** A felvétel óta eltelt idő; negatív, amíg Dani nem választott. */
  since = -1;
  private falls: Fall[] = [];
  private readonly whole: BufferGeometry[] = [];
  private readonly moved: { object: Object3D; x: number; z: number }[] = [];
  private readonly walls = new Map<Rescued, CapsuleCollider>();

  constructor(private readonly attic: Attic, private readonly uniforms: FireUniforms) {
    for (const id of RESCUED) this.walls.set(id, new CapsuleCollider(boxesGeometry([holeBox(id)])));
  }

  /** Ami alatt beszakadt, vagy be fog szakadni: a falaik, hogy a játékos ne lépjen oda. */
  get barriers(): CapsuleCollider[] { return this.falls.map(({ id }) => this.walls.get(id)!); }
  get fallen(): readonly Rescued[] { return this.falls.map(({ id }) => id); }
  /** 0..1: mennyire csapott fel a tűz a lyukakból. */
  get open(): number { return this.since < 0 ? 0 : MathUtils.smoothstep(this.since, C.fall, C.lost); }

  /** `done`: betöltés után rögtön a végállapot. */
  start(rescued: Rescued, done = false): void {
    if (this.since >= 0) return;
    this.falls = RESCUED.flatMap((id, index) => (id === rescued ? [] : [this.loosen(id, index)]));
    this.since = 0;
    this.pose();
    if (done) { this.since = C.lost; this.pose(); }
  }

  /** Igaz, amíg mozog valami. */
  update(dt: number): boolean {
    if (this.since < 0 || this.since > C.fall + C.settle + C.lost) return false;
    this.since += dt;
    this.pose();
    return this.since > C.tilt && this.since < C.fall + C.settle + dt;
  }

  private loosen(id: Rescued, index: number): Fall {
    const { attic } = this, { hole: [x0, x1, z0, z1], cut, kinds } = zoneOf(id), furniture = new Group(), x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    furniture.name = `fallen:${id}`;
    furniture.position.set(x, 0, z);
    for (const o of [...attic.object.children]) {
      const kind = MERGED.exec(o.name)?.[1];
      if (kind && o instanceof Mesh) {
        if (kinds && !kinds.includes(kind)) continue;
        const piece = this.carve(o as Mesh<BufferGeometry>, cut);
        if (!piece) continue;
        const mesh = new Mesh(piece.translate(-x, 0, -z), o.material);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData['own'] = true;
        furniture.add(mesh);
      } else if (o.position.x > cut[0] && o.position.x < cut[1] && o.position.z > cut[2] && o.position.z < cut[3]) {
        this.moved.push({ object: o, x, z });
        o.position.x -= x;
        o.position.z -= z;
        furniture.add(o);
      }
    }
    const pit = this.createPit(id), leaves = this.createPlanks(id);
    attic.object.add(furniture, pit, ...leaves);
    return { id, index, pit, furniture, leaves };
  }

  /** A háló azon háromszögei, amelyeknek a közepe a téglalap fölött van; az eredetiből kimaradnak. */
  private carve(mesh: Mesh<BufferGeometry>, [x0, x1, z0, z1]: Rect): BufferGeometry | undefined {
    const { geometry } = mesh, p = geometry.getAttribute('position'), index = geometry.index, count = index ? index.count : p.count, kept: number[] = [], out: number[] = [];
    for (let i = 0; i < count; i += 3) {
      const a = index ? index.getX(i) : i, b = index ? index.getX(i + 1) : i + 1, c = index ? index.getX(i + 2) : i + 2;
      const x = (p.getX(a) + p.getX(b) + p.getX(c)) / 3, y = (p.getY(a) + p.getY(b) + p.getY(c)) / 3, z = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3;
      (x > x0 && x < x1 && z > z0 && z < z1 && y < C.top ? out : kept).push(a, b, c);
    }
    if (out.length === 0) return undefined;
    const piece = new BufferGeometry();
    for (const [name, from] of Object.entries(geometry.attributes)) {
      const { itemSize } = from, array = new Float32Array(out.length * itemSize);
      for (let i = 0; i < out.length; i++) for (let k = 0; k < itemSize; k++) array[i * itemSize + k] = from.getComponent(out[i]!, k);
      piece.setAttribute(name, new BufferAttribute(array, itemSize));
    }
    if (!index) this.whole.push(geometry);
    geometry.setIndex(new BufferAttribute(Uint32Array.from(kept), 1));
    return piece;
  }

  /** A lyuk mélye: a födém vastagsága, alatta az égő szoba izzása. */
  private createPit(id: Rescued): Mesh<BufferGeometry, ShaderMaterial> {
    const { hole: [x0, x1, z0, z1] } = zoneOf(id), { depth, glow, slab } = BLAZE.pit;
    const mesh = new Mesh(new BoxGeometry(x1 - x0, depth, z1 - z0).translate((x0 + x1) / 2, -depth / 2 - 0.004, (z0 + z1) / 2), new ShaderMaterial({
      uniforms: { ...this.uniforms, ...smokyUniform() }, side: BackSide,
      vertexShader: 'varying vec3 vWorld; varying float vDown; void main() { vDown = -position.y; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `
        uniform float time, brightness; varying vec3 vWorld; varying float vDown;
        ${NOISE_GLSL}
        ${SMOKY_GLSL}
        void main() {
          float down = clamp(vDown / ${depth.toFixed(2)}, 0.0, 1.0), lath = step(0.5, fract(vDown * 9.0));
          float n = fbm(vec2((vWorld.x + vWorld.z) * 2.3, vWorld.y * 1.9 - time * 0.55)), fine = fbm(vWorld.xz * 5.0 + time * 0.12);
          float heat = pow(down, 1.5) * (0.45 + 1.1 * n) + step(0.985, down) * 0.5 * fine;
          vec3 c = mix(vec3(0.006, 0.004, 0.003), vec3(1.5, 0.3, 0.015), smoothstep(0.05, 0.85, heat));
          c = mix(c, vec3(2.6, 1.0, 0.09), smoothstep(0.75, 1.25, heat)) * ${glow.toFixed(2)} * (0.6 + 0.4 * brightness);
          // A födém metszete: elszenesedett gerendavég és vakolatléc.
          c = mix(vec3(0.014, 0.008, 0.006) * (0.6 + lath) + vec3(0.5, 0.07, 0.004) * smoothstep(0.55, 0.8, fine), c, smoothstep(${slab.toFixed(2)}, ${(slab + 0.06).toFixed(2)}, vDown));
          gl_FragColor = smoky(vec4(c, 1.0), vWorld);
        }`,
    }));
    mesh.name = `pit:${id}`;
    return mesh;
  }

  /** A kettétört deszkák: két szárny, a lyuk két végén csüngve maradnak. */
  private createPlanks(id: Rescued): Group[] {
    const { hole: [x0, x1, z0, z1] } = zoneOf(id), rows = Math.floor((z1 - z0) / ATTIC.plank), half = (x1 - x0) / 2;
    const timber = (this.attic.object.getObjectByName('attic:timber') as Mesh<BufferGeometry, MeshStandardMaterial>).material;
    return [1, -1].map((side) => {
      const kit = new LoftKit(side > 0 ? 71 : 72).at({ x: 0, z: 0, yaw: 0 }), leaf = new Group();
      for (let i = 0; i < rows; i++) {
        const z = z0 + i * ATTIC.plank + 0.004, reach = half + (kit.rnd() - 0.5) * 0.3, tone = 0x6a5a4c;
        kit.box('timber', side > 0 ? 0 : -reach, side > 0 ? reach : 0, -C.plank - 0.003, -0.003, z, z + ATTIC.plank - 0.008, tone);
      }
      for (const [, geometry] of kit.merged()) {
        const mesh = new Mesh(geometry, timber);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData['own'] = true;
        leaf.add(mesh);
      }
      leaf.position.x = side > 0 ? x0 : x1;
      leaf.name = `planks:${id}`;
      return leaf;
    });
  }

  /** Megbillen, aztán zuhan: a két szárny lecsapódik, a bútor bukfencezve tűnik el a tűzben. */
  private pose(): void {
    const { since } = this, tilting = MathUtils.smoothstep(since, C.tilt, C.fall), t = Math.max(0, since - C.fall), rad = MathUtils.degToRad;
    for (const { index, pit, furniture, leaves } of this.falls) {
      const open = since >= C.tilt, way = index % 2 ? 1 : -1, drop = C.gravity * t * t / 2, swing = Math.min(1, t * t * 5);
      this.attic.fallen.value[index] = open ? 1 : 0;
      pit.visible = open;
      furniture.position.y = -C.sink * tilting - drop;
      furniture.rotation.set(rad(C.lean * 0.6 * tilting + C.tumble * 0.5 * t), 0, rad(way * (C.lean * tilting + C.tumble * t)));
      furniture.visible = drop < BLAZE.pit.depth;
      leaves.forEach((leaf, i) => {
        leaf.visible = open;
        // Lecsapódás után kicsit visszaleng.
        const settle = t > 0.45 ? 5 * Math.exp(-(t - 0.45) * 4) * Math.sin((t - 0.45) * 11) : 0;
        leaf.rotation.z = (i ? 1 : -1) * rad(C.lean * 0.5 * tilting * (1 - swing) + (C.hang - i * 9) * swing + settle);
      });
    }
  }

  /** A padlás visszaáll: a hálók egyben, a tárgyak a helyükön. */
  dispose(): void {
    for (const { object, x, z } of this.moved) { object.position.x += x; object.position.z += z; this.attic.object.add(object); }
    this.moved.length = 0;
    for (const g of this.whole) g.setIndex(null);
    this.whole.length = 0;
    for (const { pit, furniture, leaves } of this.falls) {
      for (const o of [pit, furniture, ...leaves]) { o.removeFromParent(); o.traverse((m) => { if (m instanceof Mesh && (m === pit || m.userData['own'])) m.geometry.dispose(); }); }
      pit.material.dispose();
    }
    this.falls = [];
    this.attic.fallen.value.fill(0);
    this.since = -1;
  }
}

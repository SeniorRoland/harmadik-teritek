import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, type Material, MathUtils, Matrix4, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { COAL_PRINTS as COAL, FIGURES, FOOTPRINTS as F, GROUND, HOUSE, PLAYER, type SoleId, STEP, YARD } from '../config';
import { floorHeight } from './layout';
import { atMine, mineSnow } from './mine/plan';
import { OUTSIDE, roomAt } from './rooms';

/** `yaw`: merre mutat az orra; 0 = észak, a ház felé. */
export interface Print { x: number; z: number; yaw: number; side: 1 | -1 }

/** Az érkező nyomai a kaputól a bejáratig. Kifelé vezető nyom nincs. */
export function arrivalPrints(): Print[] {
  const out: Print[] = [];
  const last = HOUSE.depth + HOUSE.outerWall / 2 + STEP.depth + F.soles.marci.size[0] / 2;
  let side: 1 | -1 = 1;
  for (let z: number = YARD.gate.z, i = 0; z > last; z -= YARD.footprintStride, i++) {
    out.push({ x: YARD.gate.x + side * F.spread, z, yaw: -side * 0.09 + Math.sin(i * 2.7) * 0.04, side });
    side = side === 1 ? -1 : 1;
  }
  return out;
}

const position = new Vector3(), scale = new Vector3(), turn = new Quaternion(), matrix = new Matrix4(), UP = new Vector3(0, 1, 0);

export class PrintMesh {
  readonly object: InstancedMesh<PlaneGeometry, Material>;
  /** 0: a jobb láb képe, 1: a balé. Csak a kettős képű talp nézi. */
  private readonly foot: InstancedBufferAttribute;
  /** Mennyire látszik; csak a szénpor nézi. */
  private readonly dust: InstancedBufferAttribute;
  constructor(max: number, readonly size: readonly [number, number], material: Material) {
    this.object = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, max);
    this.foot = new InstancedBufferAttribute(new Float32Array(max), 1).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    this.dust = new InstancedBufferAttribute(new Float32Array(max).fill(1), 1).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    this.object.geometry.setAttribute('foot', this.foot).setAttribute('dust', this.dust);
    this.object.instanceMatrix.setUsage(DynamicDrawUsage);
    this.object.count = 0;
    this.object.frustumCulled = false;
    this.object.receiveShadow = true;
  }
  set(index: number, p: Print, y: number = GROUND.level + F.lift, dust = 1): void {
    matrix.compose(position.set(p.x, y, p.z), turn.setFromAxisAngle(UP, p.yaw), scale.set(this.size[1] * F.margin[1], 1, this.size[0] * F.margin[0]));
    this.object.setMatrixAt(index, matrix);
    this.foot.setX(index, p.side === 1 ? 0 : 1);
    this.dust.setX(index, dust);
    this.foot.needsUpdate = this.dust.needsUpdate = true;
    this.object.count = Math.max(this.object.count, index + 1);
    this.object.instanceMatrix.needsUpdate = true;
  }
}

export function createPrintMaterial(sole: SoleId): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color: 0x8d99b0, roughness: 0.95, transparent: true, opacity: F.opacity, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, name: 'footprint',
  });
  if (!F.soles[sole].pair) return material;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute float foot;\nvoid main() {').replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_MAP
        vMapUv.x = (vMapUv.x + foot) * 0.5;
      #endif
      #ifdef USE_NORMALMAP
        vNormalMapUv.x = (vNormalMapUv.x + foot) * 0.5;
      #endif`);
  };
  material.customProgramCacheKey = () => 'footprint-pair';
  return material;
}
/** Szénpor a padlón: elnyeli a fényt, ezért nem kell megvilágítani. A két láb képe egymás mellett van, mint a hóban lévő nyomé. */
export function createCoalMaterial(): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ color: COAL.color, transparent: true, opacity: COAL.opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, name: 'coalPrint' });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute float foot;\nattribute float dust;\nvarying float vDust;\nvoid main() {\nvDust = dust;').replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_MAP
        vMapUv.x = (vMapUv.x + foot) * 0.5;
      #endif`);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying float vDust;\nvoid main() {').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vDust;');
  };
  material.customProgramCacheKey = () => 'coal-print';
  return material;
}

/** Talpanként egy anyag: a mintájuk a textúrában van. */
export type PrintMaterials = Readonly<Record<SoleId, MeshStandardMaterial>>;
export const createPrintMaterials = (): PrintMaterials => ({ marci: createPrintMaterial('marci'), dani: createPrintMaterial('dani'), gabor: createPrintMaterial('gabor') });

/** A délutáni látogató nyomai: Marci bácsi csizmája. */
export function createArrivalPrints(prints: readonly Print[], material: MeshStandardMaterial): InstancedMesh {
  const mesh = new PrintMesh(prints.length, F.soles.marci.size, material);
  prints.forEach((p, i) => mesh.set(i, p));
  mesh.object.name = 'arrivalPrints';
  return mesh.object;
}

/** Egy ember nyomai, a saját talpával: járás közben keletkeznek, alapesetben csak a hóban. */
export class WalkPrints {
  readonly mesh: PrintMesh;
  /** A hóban lévő nyomok. */
  readonly prints: Print[] = [];
  protected total = 0;
  private steps = 0;
  private x = 0;
  private z = 0;

  constructor(sole: SoleId, material: Material = createPrintMaterial(sole), private readonly max: number = YARD.maxPlayerPrints) {
    this.mesh = new PrintMesh(max, F.soles[sole].size, material);
    this.mesh.object.name = `${sole}Prints`;
  }

  get count(): number { return Math.min(this.total, this.max); }

  /** Hagy-e nyomot itt. */
  protected marks(x: number, z: number): boolean { return roomAt(x, z) === OUTSIDE && floorHeight(x, z) === GROUND.level; }
  protected put(index: number, print: Print): void { this.mesh.set(index, print, atMine(print.x) ? GROUND.level + mineSnow(print.x, print.z) + F.lift : undefined); }

  clear(): void { this.total = this.mesh.object.count = this.prints.length = 0; }

  /** Egy korábban megtett út nyomai, a pontokon végig. */
  trail(path: readonly { x: number; z: number }[], stride: number): void {
    let strides = 0;
    path.forEach((to, i) => {
      const from = path[i - 1];
      if (!from) { this.update(to.x, to.z, 0); return; }
      const n = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / (stride / 4));
      const step = Math.hypot(to.x - from.x, to.z - from.z) / n / stride;
      for (let k = 1; k <= n; k++) this.update(from.x + ((to.x - from.x) * k) / n, from.z + ((to.z - from.z) * k) / n, strides += step);
    });
  }

  /** `strides`: az összes megtett út lépésekben. */
  update(x: number, z: number, strides: number): void {
    const steps = Math.floor(strides + 1e-6);
    const dx = x - this.x, dz = z - this.z, length = Math.hypot(dx, dz);
    // Ha nagyot ugrott, áthelyezték: nincs irány, nincs nyom.
    const moved = length > 1e-5 && length < PLAYER.fastStrideLength * 1.5;
    if (steps !== this.steps && moved && this.marks(x, z)) {
      const side = steps % 2 === 0 ? 1 : -1;
      const index = this.total++ % this.max, print: Print = {
        x: x + (-dz / length) * side * F.spread, z: z + (dx / length) * side * F.spread, yaw: Math.atan2(-dx, -dz), side,
      };
      this.prints[index] = print;
      this.put(index, print);
    }
    this.steps = steps;
    this.x = x;
    this.z = z;
  }
}

/** Ahol az álarcos hosszan megállt. */
export type CoalStand = keyof typeof COAL.stands;
export const COAL_STANDS: readonly CoalStand[] = ['coalGirl', 'coalFront'];

/** Az álarcos szénporos nyomai a ház padlóján: a pinceajtónál a legfeketébbek, és ahogy lekopik a talpáról a por, halványulnak. */
export class CoalPrints extends WalkPrints {
  private limit: number = COAL.max - COAL.reserve;
  /** Hány lábpár van már meg az egyes helyeken. */
  private readonly stood = new Map<CoalStand, number>();

  constructor(readonly material = createCoalMaterial()) {
    super(COAL.sole, material, COAL.max);
    this.mesh.object.name = 'coalPrints';
  }
  override clear(): void { super.clear(); this.stood.clear(); }

  /** Látszik-e, hogy itt sokáig állt. */
  has(id: CoalStand): boolean { return this.stood.get(id) === COAL.stands[id].feet.length; }

  /** Lerakja, ahol sokáig állt: egymásra taposott, friss fekete nyomok. Ha a körútja nem ért el odáig, a hozzá vezető lépéseket is. `pairs`: ennyi lábpárig. */
  stand(id: CoalStand, pairs: number = COAL.stands[id].feet.length): void {
    const { at, face, via, feet } = COAL.stands[id], done = this.stood.get(id) ?? 0, upTo = Math.min(pairs, feet.length);
    if (upTo <= done) return;
    this.stood.set(id, upTo);
    if (!done && !this.prints.some((p) => Math.hypot(p.x - at.x, p.z - at.z) < COAL.near)) {
      this.limit = COAL.max;
      this.trail([via, at], FIGURES.masked.stride);
      this.limit = COAL.max - COAL.reserve;
    }
    const toward = Math.atan2(at.x - face.x, at.z - face.z);
    for (const [right, ahead, turn] of feet.slice(done, upTo)) for (const side of [1, -1] as const) {
      const yaw = toward + MathUtils.degToRad(turn), across = right + side * F.spread, print: Print = {
        x: at.x + Math.cos(yaw) * across - Math.sin(yaw) * ahead, z: at.z - Math.sin(yaw) * across - Math.cos(yaw) * ahead, yaw, side,
      };
      const index = this.total++;
      this.prints[index] = print;
      this.mesh.set(index, print, COAL.lift);
    }
  }

  // A legelső nyomok mutatják, honnan jött: azokat sosem írja felül.
  protected override marks(x: number, z: number): boolean { return this.total < this.limit && roomAt(x, z) !== OUTSIDE; }
  protected override put(index: number, print: Print): void {
    this.mesh.set(index, print, COAL.lift, Math.max(COAL.worn, 1 - ((1 - COAL.worn) * index) / COAL.over));
  }
}

import { BoxGeometry, type BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, LatheGeometry, MathUtils, Matrix4, SphereGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { beamMatrix } from '../boxes';
import type { Box } from '../layout';
import { seeded } from '../random';
import type { SurfaceId } from '../surfaces';
import type { Spot } from './Kit';

/** A padlás anyagai: mind ismétlődő, méterben mért textúra. A `gloss` sima színű üveg, zománc és festék. */
export type LoftKind = Extract<SurfaceId, 'timber' | 'planks' | 'linen' | 'iron' | 'card' | 'leather' | 'brick' | 'rug' | 'rock'> | 'gloss';
type P3 = readonly [number, number, number];

const tint = new Color();

/** Tárgyak anyagonként egy hálóban. A textúra mindenhol a valódi méretében látszik, a csúcsonkénti szín csak árnyalja. */
export class LoftKit {
  readonly place = new Matrix4();
  readonly rnd: () => number;
  private readonly parts = new Map<LoftKind, BufferGeometry[]>();

  constructor(seed: number) { this.rnd = seeded(seed); }

  at({ x, y = 0, z, yaw }: Spot, tiltX = 0, tiltZ = 0): this {
    this.place.makeRotationY(MathUtils.degToRad(yaw)).multiply(new Matrix4().makeRotationX(MathUtils.degToRad(tiltX))).multiply(new Matrix4().makeRotationZ(MathUtils.degToRad(tiltZ))).setPosition(x, y, z);
    return this;
  }

  /** `wrap`: a geometria saját UV-je, ennyi méteren körbefuttatva. Nélküle a lapok síkjában mér, és az erezet a darab hosszában fut. */
  add(kind: LoftKind, source: BufferGeometry, color = 0xffffff, wrap?: readonly [number, number]): void {
    const g = source.index ? source.toNonIndexed() : source, p = g.getAttribute('position'), n = g.getAttribute('normal'), own = g.getAttribute('uv'), uv: number[] = [], colors: number[] = [];
    const du = this.rnd() * 3, dv = this.rnd() * 3;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!, size = [max.x - min.x, max.y - min.y, max.z - min.z], q = [0, 0, 0];
    tint.set(color);
    for (let i = 0; i < p.count; i++) {
      if (wrap) uv.push(du + own.getX(i) * wrap[0], dv + own.getY(i) * wrap[1]);
      else {
        // Háromszögenként egy irány, hogy a görbült felületen se szakadjon.
        const k = i - (i % 3), m = [0, 1, 2].map((a) => Math.abs(n.getComponent(k, a) + n.getComponent(k + 1, a) + n.getComponent(k + 2, a))), flat = m.indexOf(Math.max(...m));
        const [a, b] = ([0, 1, 2] as const).filter((axis) => axis !== flat).sort((s, t) => size[t]! - size[s]!) as [number, number];
        q[0] = p.getX(i); q[1] = p.getY(i); q[2] = p.getZ(i);
        uv.push(du + q[a]!, dv + q[b]! + flat * 0.37);
      }
      tint.toArray(colors, i * 3);
    }
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    g.applyMatrix4(this.place);
    const list = this.parts.get(kind);
    if (list) list.push(g); else this.parts.set(kind, [g]);
  }

  box(kind: LoftKind, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color?: number): void {
    this.add(kind, new BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), color);
  }
  boxOf(kind: LoftKind, b: Box, color?: number): void { this.box(kind, b.x0, b.x1, b.y0, b.y1, b.z0, b.z1, color); }

  /** Rúd két pont között. `worn`: ennyire egyenetlen, méterben: a bárdolt gerenda se nem egyenes, se nem éles. */
  bar(kind: LoftKind, from: P3, to: P3, width: number, depth: number, color?: number, worn = 0): void {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]), steps = worn ? Math.max(3, Math.round(length / 0.16)) : 1;
    const g = new BoxGeometry(width, length, depth, worn ? 2 : 1, steps, worn ? 2 : 1), p = g.getAttribute('position');
    if (worn) {
      const [a, b, c, d] = [this.rnd() * 9, this.rnd() * 9, this.rnd() * 9, this.rnd() * 9], bow = (this.rnd() - 0.5) * worn * 2.4;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), sx = Math.sign(x), sz = Math.sign(z), t = y / length;
        // Az él középen kerek, a lapokon a bárd nyoma hullámzik.
        const edge = sx && sz ? 0.86 + 0.05 * Math.sin(y * 7 + a + sx * 2 + sz) : 1;
        p.setX(i, x * edge + worn * (0.5 * Math.sin(y * 3.1 + a + sx) + 0.35 * Math.sin(y * 8.3 + b + sz * 2)) + bow * (0.25 - t * t) * 4);
        p.setZ(i, z * edge + worn * (0.5 * Math.sin(y * 2.7 + c + sz) + 0.35 * Math.sin(y * 9.1 + d + sx * 2)));
      }
      g.computeVertexNormals();
    }
    // A textúra a darab saját terében, a hossza mentén fut, csak utána kerül a helyére.
    const keep = this.place.clone();
    this.place.multiply(beamMatrix(from, to));
    this.add(kind, g, color);
    this.place.copy(keep);
  }

  tube(kind: LoftKind, x: number, y: number, z: number, bottom: number, top: number, h: number, color?: number, sides = 16): void {
    this.add(kind, new CylinderGeometry(top, bottom, h, sides).translate(x, y + h / 2, z), color, [Math.max(0.05, Math.PI * (top + bottom)), h]);
  }
  ball(kind: LoftKind, x: number, y: number, z: number, r: number, color?: number, squash = 1, detail = 12): void {
    this.add(kind, new SphereGeometry(r, detail, Math.ceil(detail * 0.7)).scale(1, squash, 1).translate(x, y, z), color, [r * 6, r * 3]);
  }
  lathe(kind: LoftKind, x: number, y: number, z: number, profile: readonly (readonly [number, number])[], color?: number, sides = 20): void {
    const widest = Math.max(...profile.map(([r]) => r)), tall = profile.reduce((s, [r, h], i) => (i ? s + Math.hypot(r - profile[i - 1]![0], h - profile[i - 1]![1]) : 0), 0);
    this.add(kind, new LatheGeometry(profile.map(([r, h]) => new Vector2(r, h)), sides).translate(x, y, z), color, [widest * Math.PI * 2, tall]);
  }
  /** Szögfejek egy sorban. */
  nails(from: P3, to: P3, count: number, r = 0.005): void {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      this.ball('iron', from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t, r, 0x8a8580, 1, 6);
    }
  }

  merged(): [LoftKind, BufferGeometry][] {
    return [...this.parts].map(([kind, list]) => {
      const g = mergeGeometries(list);
      for (const p of list) p.dispose();
      return [kind, g];
    });
  }
}

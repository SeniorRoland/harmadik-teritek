import { type BufferGeometry, BoxGeometry, Color, CylinderGeometry, Float32BufferAttribute, LatheGeometry, MathUtils, Matrix4, SphereGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ART, ART_SIZE, type ArtId } from '../../config';
import type { Box } from '../layout';
import { seeded } from '../random';

/** Matt felület (a közös kép is ezen van), fényes felület, és kétoldalas levél. */
export type KitKind = 'matte' | 'gloss' | 'leaf';
export interface Spot { x: number; y?: number; z: number; yaw: number }

const tint = new Color();
/** A képek szélét a mintavétel miatt nem használjuk. */
const EDGE = 3;
/** Ekkora fát mutat az erezet, méterben. */
const GRAIN = { length: 1.3, width: 0.55 };

/** A képtéglalap egy pontja a közös képen: `u`, `v` 0..1, a bal alsó saroktól. */
export function artUv(id: ArtId, u: number, v: number): [number, number] {
  const [x, y, w, h] = ART[id];
  return [(x + EDGE + u * (w - 2 * EDGE)) / ART_SIZE, 1 - (y + EDGE + (1 - v) * (h - 2 * EDGE)) / ART_SIZE];
}

/** Egy szoba berendezése felületenként egy hálóban, csúcsonkénti színnel, így szobánként két-három rajzolási hívás. */
export class Kit {
  readonly place = new Matrix4();
  private readonly parts = new Map<KitKind, BufferGeometry[]>();
  readonly rnd: () => number;

  /** Szám: saját véletlen; másik készlet: azéval közös, így annak a sorrendje sem változik. */
  constructor(seed: number | Kit) { this.rnd = typeof seed === 'number' ? seeded(seed) : seed.rnd; }

  /** Innentől minden ide kerül: a helyi +Z a falból kifelé, az X a fal mentén. */
  at({ x, y = 0, z, yaw }: Spot): this {
    this.place.makeRotationY(MathUtils.degToRad(yaw)).setPosition(x, y, z);
    return this;
  }

  /** `art`: a geometria saját UV-je a kép téglalapján belül. Nélküle sima szín. */
  add(kind: KitKind, source: BufferGeometry, color: number, art?: ArtId): void {
    const g = source.index ? source.toNonIndexed() : source;
    const uv = g.getAttribute('uv') as Float32BufferAttribute | undefined, count = g.getAttribute('position').count;
    const uvs: number[] = [], colors: number[] = [];
    tint.set(color);
    for (let i = 0; i < count; i++) {
      uvs.push(...(art && uv ? artUv(art, uv.getX(i), uv.getY(i)) : artUv('plain', 0.5, 0.5)));
      tint.toArray(colors, i * 3);
    }
    g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    g.applyMatrix4(this.place);
    const list = this.parts.get(kind);
    if (list) list.push(g); else this.parts.set(kind, [g]);
  }

  box(b: Box, color: number, kind: KitKind = 'matte'): void { this.add(kind, boxOf(b), color); }

  /** Deszka: az erezet a lapok hosszabb irányában fut, minden lapon máshonnan. */
  wood(b: Box, color: number): void {
    const g = boxOf(b), uv = g.getAttribute('uv');
    const [w, h, d] = [b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0], faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]] as const;
    faces.forEach(([du, dv], f) => {
      const long = Math.min(1, Math.max(du, dv) / GRAIN.length), short = Math.min(1, Math.min(du, dv) / GRAIN.width);
      const from = this.rnd() * (1 - long), side = this.rnd() * (1 - short);
      for (let i = f * 4; i < f * 4 + 4; i++) {
        const u = uv.getX(i), v = uv.getY(i), [a, c] = du >= dv ? [u, v] : [v, u];
        uv.setXY(i, from + a * long, side + c * short);
      }
    });
    this.add('matte', g, color, 'grain');
  }

  tube(kind: KitKind, x: number, y: number, z: number, bottom: number, top: number, h: number, color: number, sides = 14): void {
    this.add(kind, new CylinderGeometry(top, bottom, h, sides).translate(x, y + h / 2, z), color);
  }
  ball(kind: KitKind, x: number, y: number, z: number, r: number, color: number, squash = 1): void {
    this.add(kind, new SphereGeometry(r, 12, 9).scale(1, squash, 1).translate(x, y, z), color);
  }
  /** Forgástest a [sugár, magasság] pontokból. */
  lathe(kind: KitKind, x: number, y: number, z: number, profile: readonly (readonly [number, number])[], color: number, sides = 18): void {
    this.add(kind, new LatheGeometry(profile.map(([r, h]) => new Vector2(r, h)), sides).translate(x, y, z), color);
  }

  merged(): [KitKind, BufferGeometry][] {
    return [...this.parts].map(([kind, list]) => {
      const g = mergeGeometries(list);
      for (const p of list) p.dispose();
      return [kind, g];
    });
  }
}

const boxOf = (b: Box) => new BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0).translate((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
/** Szín világosítva vagy sötétítve. */
export const shade = (color: number, by: number): number => new Color(color).multiplyScalar(by).getHex();

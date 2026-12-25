import {
  type BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, type MeshStandardMaterial,
  SphereGeometry, TubeGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DECOR, TREE } from '../../config';
import { spruce } from '../trees';
import { Kit, shade } from './Kit';

const T = DECOR.tree;
const BULBS = [0xffb04a, 0xffb04a, 0xff5a2a, 0xffc873, 0x6fd06a, 0xffb04a, 0x5f9cff] as const;
const GLASS = [0x9c1f1c, 0xb8902f, 0x9c1f1c, 0xb9bcc0, 0x24508a, 0x2c6b45, 0xb8902f, 0x7a2458] as const;

/** Az ágak pontjai a tű-hálóból: emeletenként kifelé haladva négy keresztmetszet, a középső csúcs az ág gerince. */
function branches(needles: BufferGeometry): Vector3[][] {
  const p = needles.getAttribute('position'), out: Vector3[][] = [];
  for (let i = 0; i + 11 < p.count; i += 12) out.push([1, 4, 7, 10].map((k) => new Vector3().fromBufferAttribute(p, i + k)));
  return out;
}

/** Karácsonyfa a hálóban: égősor, régi üvegdíszek, szaloncukor, szalmacsillag, csúcsdísz, fatalp. */
export function createChristmasTree(needleMaterial: MeshStandardMaterial): { object: Group; kit: Kit } {
  const object = new Group(), kit = new Kit(1224);
  object.name = 'christmasTree';
  const { spruce: S } = TREE, up = (T.height - T.stand * 0.35) / S.height, wide = T.radius / (S.radius + 0.16);
  const needles = spruce(24).scale(wide, up, wide).translate(T.x, T.stand * 0.35, T.z);
  // A fal felőli ágak a falhoz simulnak.
  const { x1, z1 } = T.corner, q = needles.getAttribute('position');
  for (let i = 0; i < q.count; i++) q.setXYZ(i, Math.min(q.getX(i), x1), Math.max(q.getY(i), T.stand * 0.6), Math.min(q.getZ(i), z1));
  const limbs = branches(needles);

  // Az égők spirálban követik a fát, mindig a legközelebbi ágon ülnek.
  const free = new Set(limbs.keys()), wire: Vector3[] = [], centre = new Vector3();
  const low = T.stand + 0.1, high = T.height - 0.14;
  for (let i = 0; i < T.bulbs; i++) {
    const t = i / (T.bulbs - 1), y = low + (high - low) * t ** 0.88, a = 8 * Math.PI * 2 * t ** 0.8, r = T.radius * (1 - t) ** 0.85 + 0.03;
    centre.set(T.x + Math.cos(a) * r, y, T.z + Math.sin(a) * r);
    let best = -1, near = Infinity;
    for (const j of free) { const d = limbs[j]![2]!.distanceToSquared(centre); if (d < near) { near = d; best = j; } }
    if (best >= 0 && near < 0.03) { free.delete(best); wire.push(limbs[best]![2]!.clone().add(new Vector3(0, 0.012, 0))); } else wire.push(centre.clone());
  }
  const glow = wire.map((_, i) => new Color(BULBS[i % BULBS.length]!));
  const bulbs = wire.map((p, i) => {
    const g = mergeGeometries([new SphereGeometry(0.0085, 8, 6).scale(1, 1.5, 1).translate(0, 0.012, 0)]).translate(p.x, p.y, p.z), n = g.getAttribute('position').count;
    const c = glow[i]!.clone().multiplyScalar(5), colors: number[] = [];
    for (let k = 0; k < n; k++) c.toArray(colors, k * 3);
    return g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  });

  // Minden tű a közeli égők színében dereng.
  const p = needles.getAttribute('position'), light: number[] = [], v = new Vector3(), sum = new Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    sum.setRGB(0, 0, 0);
    wire.forEach((w, k) => { const c = glow[k]!, s = T.glow / (v.distanceToSquared(w) + 0.006); sum.r += c.r * s; sum.g += c.g * s; sum.b += c.b * s; });
    light.push(Math.min(sum.r, 6), Math.min(sum.g, 6), Math.min(sum.b, 6));
  }
  needles.setAttribute('glow', new Float32BufferAttribute(light, 3));

  kit.at({ x: 0, z: 0, yaw: 0 });
  const cord = new CatmullRomCurve3(wire.map((q) => q.clone().add(new Vector3(0, -0.004, 0))));
  kit.add('gloss', new TubeGeometry(cord, wire.length * 3, 0.0018, 4), 0x16301c);
  ornaments(kit, [...free].map((j) => limbs[j]!));
  stand(kit);

  const add = (name: string, geometry: BufferGeometry, material: MeshStandardMaterial | MeshBasicMaterial) => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    object.add(mesh);
  };
  add('needles', needles, needleMaterial);
  add('bulbs', mergeGeometries(bulbs), new MeshBasicMaterial({ vertexColors: true }));
  return { object, kit };
}

function ornaments(k: Kit, limbs: Vector3[][]): void {
  // A fal felőli oldalra és a csúcs közelébe nem jut dísz, hogy a többi elöl legyen.
  const tips = limbs.map((l) => l[3]!).filter((t) => t.y < T.height - 0.12 && t.y > T.stand && (T.x - t.x) + (T.z - t.z) > -0.28).sort(() => k.rnd() - 0.5);
  const hang = (t: Vector3, drop: number) => { k.tube('gloss', t.x, t.y - drop, t.z, 0.0007, 0.0007, drop, 0xb8a060, 4); return t.y - drop; };
  let i = 0;
  for (; i < Math.min(T.balls, tips.length); i++) {
    const t = tips[i]!, color = GLASS[i % GLASS.length]!, r = 0.019 + k.rnd() * 0.013, y = hang(t, 0.02) - r;
    k.tube('gloss', t.x, y + r * 0.9, t.z, r * 0.24, r * 0.2, r * 0.32, 0xb8a060, 8);
    if (i % 5 === 1) { // Hosszúkás, csavart üvegcsepp.
      k.lathe('gloss', t.x, y - r * 1.6, t.z, [[0, -r], [r * 0.25, -r * 0.4], [r * 0.7, r * 0.6], [r * 0.45, r * 1.2], [r * 0.85, r * 1.9], [r * 0.2, r * 2.6]], color, 14);
    } else if (i % 5 === 3) { // Gömb festett derékkal, benyomott közepű tükörrel.
      k.ball('gloss', t.x, y, t.z, r, color);
      k.tube('matte', t.x, y - r * 0.14, t.z, r * 1.012, r * 1.012, r * 0.28, 0xe0d8c0, 16);
      const out = new Vector3(t.x - T.x, 0, t.z - T.z).normalize();
      k.ball('gloss', t.x + out.x * r * 0.45, y, t.z + out.z * r * 0.45, r * 0.62, 0xd8b050);
    } else k.ball('gloss', t.x, y, t.z, r, color);
  }
  for (const end = Math.min(i + T.sweets, tips.length); i < end; i++) { // Szaloncukor.
    const t = tips[i]!, y = hang(t, 0.018), color = [0xc9ccd0, 0xb8902f, 0xa3281f][i % 3]!, a = k.rnd() * 3;
    k.add('gloss', new CylinderGeometry(0.0085, 0.0085, 0.036, 8).translate(0, -0.012, 0).rotateY(a).translate(t.x, y - 0.012, t.z), color);
    for (const e of [-1, 1]) k.add('matte', new ConeGeometry(0.0125, 0.02, 7, 1, true).rotateX(e > 0 ? Math.PI : 0).translate(t.x, y - 0.024 + e * 0.026, t.z), 0xe6e0d0);
  }
  for (const end = Math.min(i + T.straws, tips.length); i < end; i++) { // Szalmacsillag.
    const t = tips[i]!, y = hang(t, 0.02) - 0.034, a = Math.atan2(t.x - T.x, t.z - T.z);
    for (let s = 0; s < 4; s++) k.add('matte', new CylinderGeometry(0.0016, 0.0016, 0.07, 5).rotateZ((s / 4) * Math.PI).rotateY(a).translate(t.x, y, t.z), 0xd9b968);
    k.ball('matte', t.x, y, t.z, 0.0045, 0xa3281f);
  }
  // Csúcsdísz: egymásba ülő üveggömbök tűvel.
  const y = T.height - 0.1;
  k.lathe('gloss', T.x, y, T.z, [[0.014, 0], [0.018, 0.03], [0.034, 0.055], [0.034, 0.075], [0.013, 0.1], [0.022, 0.12], [0.022, 0.13], [0.008, 0.15], [0.004, 0.2], [0, 0.26]], 0xb3231c, 18);
  for (const [r, h] of [[0.0355, 0.065], [0.0235, 0.125]] as const) k.tube('gloss', T.x, y + h - 0.004, T.z, r, r, 0.008, 0xd8b050, 18);
}

function stand(k: Kit): void {
  k.at({ x: T.x, z: T.z, yaw: 20 });
  k.tube('matte', 0, 0.02, 0, 0.026, 0.006, T.height - 0.16, 0x4a3524, 10);
  for (const [w, d, y] of [[0.44, 0.06, 0], [0.06, 0.44, 0.04]] as const) k.wood({ x0: -w / 2, x1: w / 2, y0: y, y1: y + 0.045, z0: -d / 2, z1: d / 2 }, 0x8a6238);
  // Fehér lepel a talp körül.
  k.lathe('matte', 0, 0, 0, [[0.36, 0.002], [0.33, 0.014], [0.22, 0.05], [0.1, 0.1], [0.04, 0.112]], shade(0xe6e0d0, 0.9), 26);
}

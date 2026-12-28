import { type BufferAttribute, BoxGeometry, BufferGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Matrix4, Path, Shape, SphereGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELLAR, FENCE_SNOW as F, GROUND, HOUSE, LIGHTS, PICKET, YARD_OBJECTS as O } from '../config';
import { boxesGeometry, metricUv } from './boxes';
import { hutRoof } from './cellarPlan';
import type { Box } from './layout';
import { seeded } from './random';
import { Buckets } from './villageHouse';

/** Lekerekített hókupac a doboz helyén. `edge`: minél nagyobb, annál laposabb a közepe; 2 esetén a széle laposan fut ki, a talajba simulva. */
export function mound(b: Box, edge = 4, cells = 14): BufferGeometry {
  const g = new BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0, cells, 1, cells), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) {
    const u = (2 * p.getX(i)) / (b.x1 - b.x0), v = (2 * p.getZ(i)) / (b.z1 - b.z0), h = Math.max(0, (1 - Math.abs(u) ** edge) * (1 - Math.abs(v) ** edge)) ** (edge === 2 ? 1.5 : 0.5);
    p.setY(i, (b.y1 - b.y0) * (h * (0.85 + 0.15 * Math.sin(u * 4 + v * 3)) - 0.5));
  }
  g.computeVertexNormals();
  return metricUv(g.translate((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2));
}

/** Hó a kerítésen: sapka minden lécen és oszlopon, csík a tartókon, hófúvás a tövében. */
export function fenceSnow(fence: readonly Box[], pickets: (b: Box) => Box[]): { caps: BufferGeometry; drift: BufferGeometry } {
  const rnd = seeded(41), caps: BufferGeometry[] = [], position: number[] = [], index: number[] = [];
  const cap = (b: Box, over: number, height: number) => {
    const w = b.x1 - b.x0 + 2 * over, d = b.z1 - b.z0 + 2 * over, g = new BoxGeometry(w, height, d), p = g.getAttribute('position');
    // A teteje keskenyebb: gömbölyded, nem kocka.
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * 0.62, p.getY(i), p.getZ(i) * 0.5);
    g.computeVertexNormals();
    caps.push(g.translate((b.x0 + b.x1) / 2, b.y1 + height / 2 - 0.006, (b.z0 + b.z1) / 2));
  };
  for (const line of fence) {
    const [rails, sticks] = [pickets(line).slice(0, PICKET.railHeights.length), pickets(line).slice(PICKET.railHeights.length)];
    for (const r of rails) cap(r, 0.006, F.rail);
    for (const s of sticks) cap(s, F.over, F.cap * (0.7 + 0.6 * rnd()));
    for (const p of fencePosts(line)) cap(p, F.over, F.post);

    const alongX = line.x1 - line.x0 > line.z1 - line.z0, from = alongX ? line.x0 : line.z0, to = alongX ? line.x1 : line.z1;
    const mid = alongX ? (line.z0 + line.z1) / 2 : (line.x0 + line.x1) / 2, n = Math.ceil((to - from) / F.drift.step), side = F.drift.cells;
    for (let i = 0; i <= n; i++) {
      const a = from + ((to - from) * i) / n, taper = Math.min(1, (0.15 + a - from) / 0.9, (0.15 + to - a) / 0.9);
      const height = F.drift.height * (0.75 + 0.35 * Math.sin(a * 0.83 + mid) + 0.25 * Math.sin(a * 2.1 + 1)) * taper;
      const first = position.length / 3;
      for (let k = 0; k <= side; k++) {
        const s = (k / side) * 2 - 1, across = mid + s * F.drift.width, y = line.y0 - 0.01 + height * (1 - s * s) ** 2;
        position.push(alongX ? a : across, y, alongX ? across : a);
        if (i < n && k < side) {
          const c = first + k, d = c + side + 1;
          index.push(...(alongX ? [c, c + 1, d, c + 1, d + 1, d] : [c, d, c + 1, c + 1, d, d + 1]));
        }
      }
    }
  }
  const drift = new BufferGeometry();
  drift.setAttribute('position', new Float32BufferAttribute(position, 3));
  drift.setAttribute('uv', new Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  drift.setIndex(index);
  drift.computeVertexNormals();
  return { caps: metricUv(mergeGeometries(caps)), drift: metricUv(drift) };
}

/** Oszlopok a kerítésben, a végein is. */
export function fencePosts(b: Box): Box[] {
  const alongX = b.x1 - b.x0 > b.z1 - b.z0, from = alongX ? b.x0 : b.z0, to = alongX ? b.x1 : b.z1, half = F.postSize / 2;
  const n = Math.max(1, Math.round((to - from) / F.postEvery));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = from + half + ((to - from - 2 * half) * i) / n, mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2;
    const x = alongX ? a : mx, z = alongX ? mz : a;
    return { x0: x - half, x1: x + half, z0: z - half, z1: z + half, y0: b.y0, y1: b.y1 + 0.08 };
  });
}

const WOOD = [0x6f6353, 0x64594b, 0x7a6d5b, 0x5b5145];

/** Féltetős melléképület: deszkafal és ajtó, mellette nyitott fásszín. A helyi origó a bal hátsó sarok. */
function shed(b: Buckets, rnd: () => number): void {
  const { width: w, depth: d, back, front, room, over, snow } = O.shed, pick = () => WOOD[Math.floor(rnd() * WOOD.length)]!;
  const roof = (z: number) => back + ((front - back) * z) / d, t = 0.03, plank = 0.17;
  const boards = (from: number, to: number, put: (a: number, c: number) => Box) => {
    const n = Math.round((to - from) / plank), step = (to - from) / n;
    for (let i = 0; i < n; i++) b.box('wood', [put(from + i * step + 0.004, from + (i + 1) * step - 0.004)], pick());
  };
  const base = 0.04;
  boards(0, w, (a, c) => ({ x0: a, x1: c, y0: base, y1: roof(t), z0: 0, z1: t }));
  for (const x of [0, room, w - t]) boards(0, d, (a, c) => ({ x0: x, x1: x + t, y0: base, y1: roof(c), z0: a, z1: c }));
  // Az elején ajtó, fölötte és mellette deszka.
  const [d0, d1] = [room / 2 - 0.45, room / 2 + 0.45], dh = 1.78;
  boards(0, d0, (a, c) => ({ x0: a, x1: c, y0: base, y1: front, z0: d - t, z1: d }));
  boards(d1, room, (a, c) => ({ x0: a, x1: c, y0: base, y1: front, z0: d - t, z1: d }));
  b.box('wood', [{ x0: d0, x1: d1, y0: dh, y1: front, z0: d - t, z1: d }], WOOD[1]);
  for (let i = 0; i < 6; i++) b.box('wood', [{ x0: d0 + 0.01 + i * 0.147, x1: d0 + 0.147 * (i + 1), y0: 0.07, y1: dh - 0.01, z0: d - t, z1: d + 0.012 }], [0x4f5a4a, 0x495344, 0x566252][i % 3]);
  b.box('wood', [0.35, 1.45].map((y) => ({ x0: d0 + 0.03, x1: d1 - 0.03, y0: y, y1: y + 0.12, z0: d + 0.012, z1: d + 0.036 })), 0x3f4a3c);
  b.box('wood', [{ x0: d1 - 0.12, x1: d1 - 0.09, y0: 0.93, y1: 1.08, z0: d + 0.012, z1: d + 0.05 }], 0x1d1c1b);
  // Oszlopok és gerendák.
  const post = 0.12;
  b.box('wood', [
    ...[0, room - post / 2, w - post].map((x) => ({ x0: x, x1: x + post, y0: 0, y1: front, z0: d - post, z1: d + 0.002 })),
    { x0: -0.05, x1: w + 0.05, y0: front - 0.13, y1: front, z0: d - 0.1, z1: d + 0.03 },
  ], 0x5a4d3e);

  // Tető és a rajta fekvő hó, dél felé lejtve.
  const angle = Math.atan2(back - front, d), long = (d + 2 * over) / Math.cos(angle), cx = w / 2, cz = d / 2, cy = (back + front) / 2;
  const tilt = new Matrix4().makeRotationX(angle).setPosition(cx, cy, cz), hw = w / 2 + 0.2;
  b.add('wood', new BoxGeometry(2 * hw, 0.07, long).translate(0, 0.035, 0).applyMatrix4(tilt), 0x4d443a);
  b.add('snow', mound({ x0: -hw + 0.02, x1: hw - 0.02, y0: 0.07, y1: 0.07 + snow, z0: -long / 2 + 0.02, z1: long / 2 + 0.03 }, 14, 22).applyMatrix4(tilt));
  for (let x = -0.1; x < w + 0.1; x += 0.13 + rnd() * 0.3) {
    const length = 0.06 + 0.26 * rnd() ** 2;
    b.add('snow', new ConeGeometry(0.012 + length * 0.05, length, 5, 1, true).rotateX(Math.PI).translate(x, roof(d + over) + 0.01 - length / 2, d + over - 0.02));
  }

  // Hasított fa a nyitott részben, a tetején behordott hó.
  const from = room + 0.18, to = w - 0.16;
  for (let row = 0; row < 8; row++) for (let x = from + (row % 2) * 0.07; x < to; x += 0.155) {
    const r = 0.068 + rnd() * 0.014;
    b.add('wood', new CylinderGeometry(r, r, 0.8 + rnd() * 0.12, 6 + Math.floor(rnd() * 2)).rotateX(Math.PI / 2).rotateZ(rnd() * 0.02).translate(x, 0.1 + row * 0.14, 1.35), [0x8a7458, 0x75614a, 0x9a8465][Math.floor(rnd() * 3)]);
  }
  // Üres szög a hátfalon, körülötte a lámpa alakja: ott nem fakult ki a fa.
  const { nail } = O, nx = (room + w) / 2, [pw, ph] = nail.patch;
  const top = nail.height - 0.12, paler = (x0: number, x1: number, y0: number, y1: number): Box => ({ x0: nx + x0, x1: nx + x1, y0, y1, z0: t, z1: t + 0.004 });
  b.add('wood', boxesGeometry([paler(-pw / 2, pw / 2, top - ph, top), paler(-pw / 4, pw / 4, top, top + 0.05), paler(-0.012, 0.012, top + 0.05, nail.height + 0.01)]), 0xb39a78, nail.brighter);
  b.add('wood', new CylinderGeometry(0.008, 0.008, 0.1, 6).rotateX(Math.PI / 2 - 0.35).translate(nx, nail.height, t + 0.04), 0x14110f);
  // Hófúvás a fal tövében.
  b.add('snow', mound({ x0: -0.05, x1: room - 0.1, y0: -0.02, y1: 0.24, z0: d - 0.5, z1: d + 0.7 }, 2));
  b.add('snow', mound({ x0: w - 0.5, x1: w + 0.65, y0: -0.02, y1: 0.3, z0: 0, z1: d }, 2));
}

/** Támlás kerti pad. A helyi +Z felé néz. */
function bench(b: Buckets): void {
  const { length } = O.bench, h = length / 2, wood = 0x6a5440;
  const legs = [-h + 0.2, h - 0.28].flatMap((x) => [
    { x0: x, x1: x + 0.08, y0: 0, y1: 0.42, z0: 0.12, z1: 0.2 }, { x0: x, x1: x + 0.08, y0: 0, y1: 0.95, z0: -0.27, z1: -0.2 }, { x0: x, x1: x + 0.08, y0: 0.35, y1: 0.42, z0: -0.2, z1: 0.24 },
  ]);
  b.box('wood', legs, 0x4d3e30);
  b.box('wood', [0, 1, 2].map((i) => ({ x0: -h, x1: h, y0: 0.42, y1: 0.46, z0: -0.2 + i * 0.155, z1: -0.06 + i * 0.155 })), wood);
  b.box('wood', [0.58, 0.79].map((y) => ({ x0: -h, x1: h, y0: y, y1: y + 0.14, z0: -0.2, z1: -0.17 })), wood);
  b.add('snow', mound({ x0: -h + 0.01, x1: h - 0.01, y0: 0.45, y1: 0.68, z0: -0.17, z1: 0.27 }, 6));
  b.add('snow', mound({ x0: -h + 0.01, x1: h - 0.01, y0: 0.925, y1: 1.04, z0: -0.225, z1: -0.145 }, 8));
  for (const x of [-h + 0.24, h - 0.24]) b.add('snow', mound({ x0: x - 0.3, x1: x + 0.3, y0: -0.02, y1: 0.11, z0: -0.45, z1: 0.35 }, 2, 8));
}

/** Zárt, vastag falú gyűrű: kívülről, belülről és felülről is látszik. Az alja 0-n áll. */
function tube(outer: number, inner: number, height: number): BufferGeometry {
  const ring = new Shape().absarc(0, 0, outer, 0, Math.PI * 2);
  ring.holes.push(new Path().absarc(0, 0, inner, 0, Math.PI * 2, true));
  return new ExtrudeGeometry(ring, { depth: height, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2);
}

/** Kerekes kút: betongyűrű, két ágas, nyeregtető, tengely kerékkel, lánc és vödör. */
function well(b: Buckets): void {
  const { radius: r, wall, height: h, post, lid } = O.well;
  // Két egymásra tett betongyűrű, köztük árnyékos hézag.
  const half = h / 2, joint = 0.018;
  for (const [y, tone] of [[0, 0x7c8894], [half, 0x87939e]] as const) b.add('plaster', tube(r, r - wall, half - joint).translate(0, y, 0), tone);
  b.add('plaster', tube(r - 0.008, r - wall + 0.008, joint).translate(0, half - joint, 0), 0x4a4c4e);
  const top = h - joint;
  // Deszkafedő, rajta érintetlen hó: ide ma senki nem nézett be.
  for (let i = 0; i < 6; i++) {
    const c = r - 0.02, a = -c + (i * 2 * c) / 6, half = Math.sqrt(Math.max(0.09, c * c - Math.max(Math.abs(a), Math.abs(a + c / 3)) ** 2)) + 0.05;
    b.box('wood', [{ x0: a + 0.004, x1: a + c / 3 - 0.004, y0: top, y1: top + lid, z0: -half, z1: half }], WOOD[i % 4]);
  }
  b.add('snow', new SphereGeometry(r + 0.01, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.2, 1).translate(0, top + lid - 0.012, 0));
  const x = r + 0.02, wood = 0x5d4c3b;
  b.box('wood', [-x, x].map((c) => ({ x0: c - 0.05, x1: c + 0.05, y0: 0, y1: post, z0: -0.05, z1: 0.05 })), wood);
  const axle = h + 0.42;
  b.add('wood', new CylinderGeometry(0.065, 0.065, 2 * x, 10).rotateZ(Math.PI / 2).translate(0, axle, 0), 0x75614a);
  for (let i = 0; i < 6; i++) b.add('wood', new BoxGeometry(0.025, 0.66, 0.03).rotateX((i * Math.PI) / 6).translate(x + 0.1, axle, 0), wood);
  b.add('wood', new TorusGeometry(0.34, 0.024, 8, 32).rotateY(Math.PI / 2).translate(x + 0.1, axle, 0), 0x3a3733);
  // A lánc föl van tekerve, a vödör a kút mellett áll, havasan.
  b.add('wood', new CylinderGeometry(0.08, 0.08, 0.3, 10).rotateZ(Math.PI / 2).translate(0.05, axle, 0), 0x1c1c1d);
  b.add('wood', new CylinderGeometry(0.14, 0.11, 0.26, 14).translate(-r - 0.02, 0.17, 0.42), 0x565b5e);
  b.add('snow', new SphereGeometry(0.135, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1).translate(-r - 0.02, 0.295, 0.42));
  for (const e of [-1, 1]) {
    const side = new Matrix4().makeRotationX(e * 0.72).setPosition(0, post + 0.03, e * 0.3);
    b.add('wood', new BoxGeometry(2 * x + 0.36, 0.035, 0.86).applyMatrix4(side), 0x4d443a);
    b.add('snow', mound({ x0: -x - 0.17, x1: x + 0.17, y0: 0.017, y1: 0.12, z0: -0.42, z1: 0.42 }, 12, 10).applyMatrix4(side));
  }
  b.add('snow', mound({ x0: -r - 0.3, x1: r + 0.3, y0: -0.02, y1: 0.16, z0: -r - 0.3, z1: r + 0.3 }, 2));
}

/** Favágó tuskó, mellette behavazott hasábok. */
function block(b: Buckets, rnd: () => number): void {
  b.add('wood', new CylinderGeometry(0.24, 0.28, 0.46, 14).translate(0, 0.23, 0), 0x75614a);
  b.add('snow', mound({ x0: -0.23, x1: 0.23, y0: 0.45, y1: 0.56, z0: -0.23, z1: 0.23 }, 3, 10));
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1 + 0.4, x = Math.cos(a) * (0.45 + rnd() * 0.3), z = Math.sin(a) * (0.45 + rnd() * 0.3);
    b.add('wood', new CylinderGeometry(0.06, 0.06, 0.42, 6).rotateZ(Math.PI / 2).rotateY(rnd() * 3).translate(x, 0.05, z), 0x8a7458);
    b.add('snow', mound({ x0: x - 0.17, x1: x + 0.17, y0: 0.05, y1: 0.15, z0: z - 0.13, z1: z + 0.13 }, 3, 6));
  }
}

/** Madáretető egy karón. */
function feeder(b: Buckets): void {
  b.box('wood', [{ x0: -0.035, x1: 0.035, y0: 0, y1: 1.45, z0: -0.035, z1: 0.035 }, { x0: -0.2, x1: 0.2, y0: 1.45, y1: 1.48, z0: -0.16, z1: 0.16 }], 0x5d4c3b);
  b.box('wood', [-0.17, 0.17].flatMap((x) => [-0.13, 0.13].map((z) => ({ x0: x - 0.012, x1: x + 0.012, y0: 1.48, y1: 1.7, z0: z - 0.012, z1: z + 0.012 }))), 0x6a5440);
  for (const e of [-1, 1]) {
    const side = new Matrix4().makeRotationX(e * 0.6).setPosition(0, 1.77, e * 0.11);
    b.add('wood', new BoxGeometry(0.5, 0.018, 0.27).applyMatrix4(side), 0x4d443a);
    b.add('snow', mound({ x0: -0.24, x1: 0.24, y0: 0.008, y1: 0.07, z0: -0.13, z1: 0.13 }, 10, 8).applyMatrix4(side));
  }
}

/** A hófúvásnak az a része, amely a lejáróba lógna, elmarad. */
function outsideHut(g: BufferGeometry): BufferGeometry {
  const { x0, x1, z0, wall } = CELLAR.hut, p = g.getAttribute('position'), all = g.index!.array, kept: number[] = [], within = (i: number) => p.getX(i) > x0 + wall && p.getX(i) < x1 - wall && p.getZ(i) > z0 + wall;
  for (let i = 0; i < all.length; i += 3) if (![0, 1, 2].some((k) => within(all[i + k]!))) kept.push(all[i]!, all[i + 1]!, all[i + 2]!);
  g.setIndex(kept);
  return g;
}

/** A pincelejáró a ház mögött: alacsony téglafalak, deszkatető, rajta vastag hó. A világ koordinátáiban. */
function hut(b: Buckets): void {
  const { x0, x1, z0, wall, roof, snow, over } = CELLAR.hut, z1 = -HOUSE.outerWall / 2, y = GROUND.level - 0.05, t = wall - 0.01, mid = (x0 + x1) / 2;
  const side = new Shape();
  for (const [z, h] of [[z1, y], [z0, y], [z0, hutRoof(z0)], [z1, hutRoof(z1)]] as const) if (side.curves.length || side.currentPoint.x) side.lineTo(-z, h); else side.moveTo(-z, h);
  // A kihúzott alakzat síkja a ház falára merőleges.
  for (const x of [x0, x1 - t]) b.add('brick', new ExtrudeGeometry(side, { depth: t, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x, 0, 0), 0xa89488);
  b.box('brick', [{ x0, x1, y0: y, y1: hutRoof(z0 + t), z0, z1: z0 + t }], 0xa89488);
  const drop = hutRoof(z1) - hutRoof(z0), run = z1 - z0, angle = Math.atan2(drop, run), long = Math.hypot(run, drop) + over, w = (x1 - x0) / 2 + over, tilt = new Matrix4().makeRotationX(-angle).setPosition(mid, hutRoof((z0 + z1) / 2), (z0 + z1) / 2);
  const boards = 9;
  for (let i = 0; i < boards; i++) b.add('wood', new BoxGeometry((2 * w) / boards - 0.006, roof, long).translate(-w + ((i + 0.5) * 2 * w) / boards, roof / 2 + 0.004, -over / 2).applyMatrix4(tilt), WOOD[i % 4]);
  b.add('snow', mound({ x0: -w + 0.015, x1: w - 0.015, y0: roof, y1: roof + snow, z0: -long / 2 - over / 2 + 0.02, z1: long / 2 - over / 2 }, 14, 22).applyMatrix4(tilt));
  // Hófúvás a falak tövében.
  const level = GROUND.level - 0.02, drift = (box: Box) => b.add('snow', outsideHut(mound(box, 2)));
  drift({ x0: x0 - 0.65, x1: x0 + 0.5, y0: level, y1: level + 0.34, z0: z0 - 0.3, z1: z1 + 0.2 });
  drift({ x0: x1 - 0.45, x1: x1 + 0.55, y0: level, y1: level + 0.26, z0: z0 - 0.2, z1: z1 + 0.2 });
  drift({ x0: x0 - 0.4, x1: x1 + 0.4, y0: level, y1: level + 0.38, z0: z0 - 0.6, z1: z0 + 0.45 });
}

/** Az udvar tárgyai felületenként egy hálóban. */
export function yardObjects(): Buckets {
  const b = new Buckets(), rnd = seeded(97);
  const at = ({ x, z, yaw = 0 }: { x: number; z: number; yaw?: number }) => b.place.makeRotationY((yaw * Math.PI) / 180).setPosition(x, GROUND.level, z);
  at(O.shed); shed(b, rnd);
  at(O.bench); bench(b);
  at(O.well); well(b);
  at(O.block); block(b, rnd);
  at(O.feeder); feeder(b);
  b.place.identity();
  hut(b);
  return b;
}
export const YARD_BUCKETS = ['wood', 'snow', 'plaster', 'brick'] as const;
/** A tárgyak hava egy nyílt, árnyéktalan pont fényét kapja: a mellettük lévő talajon más tárgyak árnyéka is ott van. */
export const openSnow = (): [number, number] => [...O.openSnow];
/** Álló lapok árnyalása a csúcsszínben: a hold felé nézők világosak, a többi és a fásszín belseje sötétebb. */
export function shadeByMoon(g: BufferGeometry): BufferGeometry {
  const { moon } = LIGHTS, s = O.shed, { dark, covered } = O.moonShade, length = Math.hypot(moon.x, moon.y, moon.z);
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), old = g.getAttribute('color') as BufferAttribute | undefined, colors: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), inside = x > s.x + s.room && x < s.x + s.width - 0.02 && z > s.z && z < s.z + s.depth - 0.4 && p.getY(i) < GROUND.level + s.front;
    const facing = Math.max(0, (n.getX(i) * moon.x + n.getY(i) * moon.y + n.getZ(i) * moon.z) / length);
    const f = (dark + (1 - dark) * facing) * (inside ? covered : 1);
    colors.push((old?.getX(i) ?? 1) * f, (old?.getY(i) ?? 1) * f, (old?.getZ(i) ?? 1) * f);
  }
  return g.setAttribute('color', new Float32BufferAttribute(colors, 3));
}

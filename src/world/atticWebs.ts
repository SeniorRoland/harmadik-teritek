import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { ATTIC as A, HOUSE } from '../config';
import { roofAt } from './atticLayout';
import { atticFrame } from './atticShell';
import { seeded } from './random';

type P3 = readonly [number, number, number];
const MID = HOUSE.depth / 2, CELLS = 6;

/** Pókhálók egy hálóban: a kép bal fele sarokháló, a jobb fele lelógó foszlány. A `sway` az, mennyire lengeti a huzat. */
export function atticWebs(): BufferGeometry {
  const rnd = seeded(1986), position: number[] = [], uv: number[] = [], sway: number[] = [], u = new Vector3(), v = new Vector3(), n = new Vector3();
  const sheet = (corner: P3, a: P3, b: P3, half: 0 | 1, sag: number) => {
    u.set(...a); v.set(...b); n.crossVectors(u, v).normalize().multiplyScalar(sag * (rnd() < 0.5 ? -1 : 1));
    const at = (i: number, j: number) => {
      const s = i / CELLS, t = j / CELLS, belly = half ? t * t * Math.sin(s * 5 + corner[0] * 3) : Math.sin(Math.PI * Math.min(1, s)) * Math.sin(Math.PI * Math.min(1, t));
      position.push(corner[0] + u.x * s + v.x * t + n.x * belly, corner[1] + u.y * s + v.y * t + n.y * belly, corner[2] + u.z * s + v.z * t + n.z * belly);
      uv.push((half + 0.004 + s * 0.992) / 2, half ? 1 - t : t);
      sway.push(half ? t * t : s * t);
    };
    for (let i = 0; i < CELLS; i++) for (let j = 0; j < CELLS; j++) for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) at(i + x, j + y);
  };
  const vary = (size: number) => size * (0.7 + 0.6 * rnd());
  const { purlin, posts, window: w, collar, rafter, hatch, chimney } = A, tilt = Math.hypot(1, A.ridge / A.half);

  for (const e of [-1, 1]) {
    const z = MID + e * purlin.off, y = roofAt(z) - rafter.depth * tilt - purlin.size;
    // Az oszlopok és a szelemen sarkai, a két oromfal és a szelemen szöglete.
    for (const x of posts) for (const s of [-1, 1]) { const q = vary(0.42); sheet([x + s * 0.07, y, z + e * 0.02], [s * q, 0, 0], [0, -q * 1.1, 0], 0, 0.05); }
    for (const [x, s] of [[0.02, 1], [HOUSE.width - 0.02, -1]] as const) { const q = vary(0.6); sheet([x, y + 0.02, z - e * 0.07], [s * q, 0, 0], [0, 0.12, -e * q], 0, 0.06); sheet([x, y, z], [s * q * 0.8, 0, 0], [0, -q, 0], 0, 0.08); }
    // Foszlányok a szelemenről.
    for (let x = 0.7; x < HOUSE.width - 0.8; x += 0.7 + rnd() * 1.1) sheet([x, y + 0.01, z + (rnd() - 0.5) * 0.1], [0.3 + rnd() * 0.45, 0, 0.04], [0, -0.16 - rnd() * 0.3, 0], 1, 0.05);
    // A szarufák közt, a deszkázat előtt kifeszített nagy hálók.
    for (let i = 0; i < 12; i++) {
      if (rnd() < 0.3) continue;
      const x = 0.48 + i * rafter.every + rafter.width / 2, off = 0.35 + rnd() * 1.6, up = Math.min(off - 0.1, vary(0.55)), z0 = MID + e * off, side = rnd() < 0.5, a = rafter.every - rafter.width;
      sheet([side ? x : x + a, roofAt(z0) - 0.09, z0], [(side ? 1 : -1) * vary(0.6), 0, 0], [0, (up * A.ridge) / A.half, -e * up], 0, 0.04);
    }
  }
  for (const b of atticFrame()) {
    // Torokgerendák: a két végükön sarokháló, alattuk foszlány.
    if (Math.abs(b.from[1] - (collar.y + collar.height / 2)) > 1e-6) continue;
    const x = b.from[0], y = collar.y, z0 = b.from[2], z1 = b.to[2];
    for (const [z, e] of [[z0, 1], [z1, -1]] as const) { const q = vary(0.45); sheet([x + 0.02, y + collar.height, z], [0, 0, e * q], [0, q * 0.5, e * q * 0.85], 0, 0.04); }
    for (let k = 0; k < 2; k++) sheet([x, y + 0.01, z0 + (z1 - z0) * (0.05 + rnd() * 0.65)], [0.03, 0, 0.25 + rnd() * 0.3], [0, -0.1 - rnd() * 0.18, 0], 1, 0.04);
  }
  // A gerinc alatt, az ablak sarkaiban, a füstölő és a kémény közt, a feljáró szélén.
  for (let x = 0.6; x < HOUSE.width - 1; x += 0.9 + rnd() * 1.2) sheet([x, A.ridge - 0.12, MID], [0.45 + rnd() * 0.4, 0, 0], [0, -0.22 - rnd() * 0.3, 0], 1, 0.06);
  for (const e of [-1, 1]) sheet([HOUSE.width - 0.04, w.y + w.height / 2 + 0.03, w.z + e * (w.width / 2 + 0.03)], [0, 0, -e * vary(0.34)], [0, -vary(0.36), 0], 0, 0.02);
  sheet([chimney.x0 - 0.02, 1.35, chimney.z0 - 0.01], [-0.28, 0, 0], [0, -0.5, 0], 0, 0.03);
  sheet([A.box.x + 0.21, A.box.stand + 0.01, A.box.z + 0.1], [0.27, 0, 0], [0, 0.24, 0], 0, 0.02);
  sheet([hatch.x1 + 0.04, 0.02, hatch.z1], [0, 0, 0.3], [0, 0.04, 0], 0, 0.01);

  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('sway', new Float32BufferAttribute(sway, 1));
  g.computeVertexNormals();
  return g;
}

import { CylinderGeometry, Group, Mesh, type MeshStandardMaterial } from 'three';
import { ATTIC as A, KEEPSAKES as K } from '../config';
import { type LoftKind, LoftKit } from './decor/LoftKit';
import { shade } from './decor/Kit';

type Use = (kind: LoftKind) => MeshStandardMaterial;

function grouped(name: string, kit: LoftKit, use: Use): Group {
  const group = new Group();
  for (const [kind, geometry] of kit.merged()) {
    const mesh = new Mesh(geometry, use(kind));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.name = name;
  return group;
}

/** Papa naplója: kockás füzet vászonkötésben. Az origó az alja közepe. */
export function createDiaryBook(use: Use): Group {
  const kit = new LoftKit(92).at({ x: 0, z: 0, yaw: 0 }), { w: W, d: D } = K.diary;
  for (const [a, b] of [[0, 0.003], [0.02, 0.023]] as const) kit.box('leather', -W, W, a, b, -D, D, 0x6a4a40);
  kit.box('leather', W - 0.003, W, 0, 0.023, -D, D, 0x5a3e36);
  kit.box('card', -W + 0.003, W - 0.003, 0.003, 0.02, -D + 0.003, D - 0.003, 0xe0d2ae);
  return grouped('diary', kit, use);
}

/** A családi album: vastag, bordó bőrkötés rézsarkokkal, a lapjai közül kilógó képekkel. Az origó az alja közepe. */
export function createAlbum(use: Use): Group {
  const kit = new LoftKit(1961).at({ x: 0, z: 0, yaw: 0 }), [w, h, d] = A.album.size, X = w / 2, Z = d / 2, t = K.album.cover, RED = 0xa8443a, BRASS = 0xd8b06a;
  for (const [a, b] of [[0, t], [h - t, h]] as const) kit.box('leather', -X, X, a, b, -Z, Z, RED);
  // Lekerekített gerinc.
  kit.add('leather', new CylinderGeometry(h / 2, h / 2, d, 14, 1, false, Math.PI, Math.PI).rotateX(Math.PI / 2).translate(-X + 0.002, h / 2, 0), shade(RED, 0.82));
  const pages = 7, step = (h - 2 * t) / pages;
  for (let i = 0; i < pages; i++) { const in_ = 0.006 + kit.rnd() * 0.004; kit.box('card', -X + 0.004, X - in_, t + i * step + 0.0004, t + (i + 1) * step - 0.0006, -Z + in_, Z - in_, shade(0xe6dcc2, 0.82 + kit.rnd() * 0.25)); }
  // Két kicsúszott kép széle.
  kit.box('card', X - 0.07, X + 0.012, h * 0.55, h * 0.55 + 0.0006, -0.02, 0.055, 0xf2ead6);
  kit.box('card', -0.04, 0.05, h * 0.36, h * 0.36 + 0.0006, -Z - 0.01, -Z + 0.04, 0xf2ead6);
  // Dombornyomott keret és egy ovális kép helye a fedélen.
  const [fx, fz] = [X - 0.03, Z - 0.03], line = 0.0022, y = h + 0.0007;
  for (const s of [-1, 1]) { kit.box('gloss', -fx, fx, h - 0.0005, y, s * fz - line, s * fz + line, BRASS); kit.box('gloss', s * fx - line, s * fx + line, h - 0.0005, y, -fz, fz, BRASS); }
  kit.add('gloss', new CylinderGeometry(0.036, 0.038, 0.003, 30).scale(1, 1, 1.25).translate(0, h + 0.0012, 0), BRASS);
  kit.add('card', new CylinderGeometry(0.031, 0.031, 0.001, 30).scale(1, 1, 1.25).translate(0, h + 0.003, 0), 0x9a8a70);
  for (const s of [-1, 1]) for (const a of [0, h]) kit.box('iron', X - 0.026, X + 0.0015, a - 0.0015, a + 0.0015, s > 0 ? Z - 0.026 : -Z - 0.0015, s > 0 ? Z + 0.0015 : -Z + 0.026, BRASS);
  return grouped('album', kit, use);
}

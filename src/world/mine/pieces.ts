import { CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { DOOR, GROUND, MINE as M } from '../../config';
import { SIGNAL_IDS } from '../../story/chapter4/puzzles/signals';
import { SWITCH_IDS } from '../../story/chapter4/puzzles/power';
import { TAGS } from '../../story/chapter4/puzzles/tagBoard';
import { shade } from '../decor/Kit';
import type { LoftKit } from '../decor/LoftKit';
import { LEDGER, PAGE_ASPECT } from './ledger';
import { doorSteps, M_TRESTLES, stairBoxes } from './plan';

const IRON = 0x6a625c, RUST = 0x8a5236, PAINT = 0x5d6a60, TRIM = 0xb4bba6, OLD = 0xa08a72, DARK = 0x35302c, L = GROUND.level;
const { plant: P, stairs: S, container: C, compressor: K, windows: W, tower: T, rails: R, gate: G, yard: Y, lamp, stove, corridor: O } = M, IX0 = P.x0 + P.wall, IZ0 = P.z0 + P.wall, IZ1 = P.z1 - P.wall, IX1 = P.x1 - P.wall;
const YARD_SHADE = [[0.24, 0], [0.23, 0.03], [0.1, 0.16], [0.07, 0.28]] as const;
type P3 = readonly [number, number, number];

/** Ablakkeret osztóval a falban. `bars`: rács kívül. */
function sash(k: LoftKit, w: { x0: number; x1: number; y0: number; y1: number }, z: number, columns: number, rows: number, bars = 0, color = 0x8f9488): void {
  k.at({ x: 0, z: 0, yaw: 0 });
  const t = 0.045, d = 0.03;
  for (const y of [w.y0 + t / 2, w.y1 - t / 2]) k.box('timber', w.x0 + t, w.x1 - t, y - t / 2, y + t / 2, z - d, z + d, color);
  for (const x of [w.x0 + t / 2, w.x1 - t / 2]) k.box('timber', x - t / 2, x + t / 2, w.y0, w.y1, z - d, z + d, color);
  for (let i = 1; i < columns; i++) { const x = w.x0 + ((w.x1 - w.x0) * i) / columns; k.box('timber', x - 0.02, x + 0.02, w.y0, w.y1, z - d * 0.8, z + d * 0.8, shade(color, 0.9)); }
  for (let i = 1; i < rows; i++) { const y = w.y0 + ((w.y1 - w.y0) * i) / rows; k.box('timber', w.x0, w.x1, y - 0.016, y + 0.016, z - d * 0.7, z + d * 0.7, shade(color, 0.95)); }
  for (let i = 1; i <= bars; i++) { const x = w.x0 + ((w.x1 - w.x0) * i) / (bars + 1); k.bar('iron', [x, w.y0, z + 0.12], [x, w.y1, z + 0.12], 0.016, 0.016, RUST); }
}
/** Szegély az ablak körül a fal síkján, párkánnyal. `out`: merre van a szoba. `reach`: a párkány eddig nyúlik be a falnyílásba; nélküle nincs párkány. */
export function windowTrim(k: LoftKit, w: { x0: number; x1: number; y0: number; y1: number }, face: number, out: 1 | -1, reach: number, color: number): void {
  const t = 0.075, lip = 0.008, near = face + out * 0.022, z0 = Math.min(face, near), z1 = Math.max(face, near);
  for (const [x0, x1] of [[w.x0 - t, w.x0 + lip], [w.x1 - lip, w.x1 + t]] as const) k.box('timber', x0, x1, reach ? w.y0 - t : w.y0, w.y1 - lip, z0, z1, color);
  k.box('timber', w.x0 - t - 0.012, w.x1 + t + 0.012, w.y1 - lip, w.y1 + t, z0, z1 + (out > 0 ? 0.006 : 0), shade(color, 1.06));
  if (!reach) return;
  k.box('timber', w.x0 + lip, w.x1 - lip, w.y0 - t, w.y0 - 0.014, z0, z1, color);
  const edge = face + out * 0.065, inner = face - out * reach;
  k.box('timber', w.x0 - t - 0.02, w.x1 + t + 0.02, w.y0 - 0.014, w.y0 + 0.012, Math.min(face, edge), Math.max(face, edge), shade(color, 1.1));
  k.box('timber', w.x0 + 0.001, w.x1 - 0.001, w.y0 - 0.014, w.y0 + 0.012, Math.min(face, inner), Math.max(face, inner), shade(color, 1.1));
}
/** A kiadóablak a lámpakamra és a folyosó közt: pult, tok, középső osztó, mindkét oldalon szegély, a folyosó felől felirattábla. */
export function issueWindow(k: LoftKit): void {
  const { z0, z1, y0, y1 } = W.issue, h = P.partition / 2, t = 0.04;
  k.at({ x: 0, z: 0, yaw: 0 });
  k.box('timber', P.lampRoom - 0.24, P.lampRoom + 0.3, y0 - 0.05, y0 + 0.005, z0 - 0.1, z1 + 0.1, 0x9c8468);
  // Elforgatva: a helyi X a fal hosszában fut, a helyi Z a folyosó felé mutat.
  k.at({ x: P.lampRoom, z: 0, yaw: 90 });
  const w = { x0: -z1, x1: -z0, y0, y1 }, mid = (w.x0 + w.x1) / 2;
  for (const x of [w.x0, w.x1 - t]) k.box('timber', x, x + t, y0, y1 - t, -h, h, shade(TRIM, 0.94));
  k.box('timber', w.x0, w.x1, y1 - t, y1, -h, h, shade(TRIM, 0.94));
  k.box('timber', mid - 0.02, mid + 0.02, y0, y1 - t, -0.03, 0.03, TRIM);
  windowTrim(k, w, h, 1, 0, TRIM); windowTrim(k, w, -h, -1, 0, TRIM);
  k.box('timber', w.x0, w.x1, y1 + 0.075, y1 + 0.285, h, h + 0.02, 0x3b4a42);
}
/** Lámpabura belső fala: a `profile` a külső, alulról felfelé; ez visszafelé, `thick` méterrel beljebb fut, ezért alulról látszik. */
export function shadeInside(k: LoftKit, kind: 'gloss' | 'iron', y: number, profile: readonly (readonly [number, number])[], color: number, thick = 0.002): void {
  const [top, ...rest] = [...profile].reverse(), inner = [[0, top![1] - thick], [top![0] - thick, top![1] - thick], ...rest.map(([r, h], i) => [i === rest.length - 1 ? r : r - thick, h] as const)] as const;
  k.lathe(kind, 0, y, 0, inner as readonly (readonly [number, number])[], color, 20);
}
/** Függő zománcbura zsinóron, foglalattal és körtével. */
function pendant(k: LoftKit, x: number, y: number, z: number): void {
  const outer = [[0.19, 0], [0.18, 0.02], [0.06, 0.12], [0.04, 0.16]] as const;
  k.at({ x, y, z, yaw: 0 });
  k.tube('leather', 0, -0.4, 0, 0.008, 0.008, 0.4, DARK, 8); k.tube('gloss', 0, -0.03, 0, 0.045, 0.03, 0.03, 0x2c2826, 14);
  k.lathe('gloss', 0, -0.56, 0, [...outer, [0, 0.166]], 0x47564c, 20); shadeInside(k, 'gloss', -0.56, outer, 0xc9cbc0);
  k.tube('gloss', 0, -0.505, 0, 0.02, 0.024, 0.1, 0x2c2826, 14); k.ball('gloss', 0, -0.53, 0, 0.035, 0x8d8f86);
}
/** A kapcsolótábla `i`-edik karjának helye a tábla alsó közepétől. */
export const switchAt = (i: number): [number, number] => { const Q = M.power; return [((i % Q.columns) - 1) * Q.dx, Q.first - Math.floor(i / Q.columns) * Q.dy]; };
/** Lemezszekrény a lépcső mellett: hat kar, fölöttük a főbiztosíték. A karok külön mozognak (`Mine`). */
function powerBoard(k: LoftKit): void {
  const Q = M.power, w = Q.w / 2;
  k.at({ x: Q.x, y: Q.y, z: Q.z, yaw: -90 });
  k.box('iron', -w, w, 0, Q.h, 0.001, Q.depth, 0x86907f);
  for (const s of [-1, 1]) { k.box('iron', s * w - 0.012, s * w + 0.012, -0.012, Q.h + 0.012, 0, Q.depth + 0.012, 0x66705f); k.box('iron', -w, w, s > 0 ? Q.h - 0.002 : -0.012, s > 0 ? Q.h + 0.012 : 0.002, 0, Q.depth + 0.012, 0x66705f); }
  k.box('iron', -w + 0.02, w - 0.02, 0.632, 0.64, Q.depth, Q.depth + 0.005, 0x66705f);
  for (const [x, y] of [...Array.from({ length: 6 }, (_, i) => switchAt(i)), [Q.main.x, Q.main.y] as const]) { k.box('gloss', x - 0.026, x + 0.026, y - 0.045, y + 0.045, Q.depth, Q.depth + 0.014, 0x24211e); for (const s of [-1, 1]) k.box('iron', x + s * 0.017 - 0.004, x + s * 0.017 + 0.004, y - 0.02, y + 0.02, Q.depth + 0.014, Q.depth + 0.032, 0x8d877b); }
  for (const x of [-0.2, 0, 0.2]) round(k, [Q.x - 0.05, Q.y + Q.h, Q.z + x], [Q.x - 0.05, P.ceiling, Q.z + x], 0.014, 0x7c776c, 8);
}
/** A gépház vasajtajának lapja a zsanértól (0, 0) a helyi +Z irányba. */
export function pumpsLeaf(k: LoftKit): void {
  k.at({ x: 0, z: 0, yaw: 0 });
  k.box('iron', -0.025, 0, L + 0.06, 1.84, 0.01, 1.05, 0x5f6a62);
  for (const y0 of [0, 0.75, 1.5]) k.box('iron', -0.045, -0.02, y0, y0 + 0.07, 0.01, 1.05, 0x54503f);
  for (const y0 of [1.45, 0.25]) k.box('iron', -0.055, 0, y0, y0 + 0.16, -0.03, 0.05, DARK);
  k.box('iron', -0.09, -0.02, 0.72, 0.76, 0.8, 0.97, 0xa09a8a);
}
/** Ajtótok a nyílás körül. */
function casing(k: LoftKit, id: string, thick: number, color: number): void {
  const d = M.doors.find((x) => x.id === id)!, w = d.width / 2, t = 0.05;
  k.at({ x: d.x, y: d.y ?? 0, z: d.z, yaw: d.wall === 'x' ? 0 : 90 });
  for (const s of [-1, 1]) for (const face of [-1, 1]) k.box('timber', s * w - (s < 0 ? 0.07 : 0), s * w + (s > 0 ? 0.07 : 0), 0, d.height + 0.07, face * (thick / 2) - 0.012, face * (thick / 2) + 0.012, color);
  for (const face of [-1, 1]) k.box('timber', -w - 0.07, w + 0.07, d.height, d.height + 0.07, face * (thick / 2) - 0.012, face * (thick / 2) + 0.012, color);
  k.box('timber', -w, w, 0.001, 0.012, -t, t, shade(color, 0.5));
}

/** Bányászsisak: kemény héj, karima, elöl a lámpatartó. */
function helmet(k: LoftKit, x: number, y: number, z: number, yaw: number, color: number): void {
  k.at({ x, y, z, yaw });
  k.lathe('gloss', 0, 0, 0, [[0.135, 0], [0.122, 0.012], [0.118, 0.05], [0.1, 0.095], [0.06, 0.125], [0, 0.135]], color, 16);
  k.box('leather', -0.03, 0.03, 0.05, 0.1, 0.095, 0.125, DARK);
}
/** Akkumulátoros fejlámpa a töltőállványon: a telep, a lámpafej és a kábel. */
function capLamp(k: LoftKit, x: number, y: number, z: number, yaw: number): void {
  k.at({ x, y, z, yaw });
  k.box('leather', -0.045, 0.045, 0, 0.17, -0.03, 0.03, 0x6a625c);
  k.box('iron', -0.047, 0.047, 0.15, 0.185, -0.032, 0.032, 0x9a948a);
  k.add('gloss', new CylinderGeometry(0.031, 0.026, 0.045, 14).rotateX(Math.PI / 2).translate(0, 0.225, 0.02), DARK);
  k.add('gloss', new CylinderGeometry(0.026, 0.026, 0.004, 14).rotateX(Math.PI / 2).translate(0, 0.225, 0.044), 0xc9cfca);
  k.bar('leather', [0.03, 0.17, 0], [0.012, 0.215, -0.004], 0.009, 0.009, DARK);
}
/** Egyszerű támlás szék. */
function chair(k: LoftKit, x: number, y: number, z: number, yaw: number, tone = OLD): void {
  k.at({ x, y, z, yaw });
  k.box('timber', -0.2, 0.2, 0.42, 0.45, -0.2, 0.2, tone);
  for (const sx of [-0.17, 0.17]) { k.box('timber', sx - 0.018, sx + 0.018, 0, 0.42, 0.14, 0.18, tone); k.bar('timber', [sx, 0, -0.17], [sx, 0.92, -0.23], 0.036, 0.036, tone); }
  for (const y0 of [0.62, 0.78]) k.box('timber', -0.18, 0.18, y0, y0 + 0.07, -0.225, -0.2, shade(tone, 0.9));
}
function table(k: LoftKit, x: number, y: number, z: number, yaw: number, w: number, d: number, h: number, tone = OLD): void {
  k.at({ x, y, z, yaw });
  k.box('timber', -w / 2, w / 2, h - 0.035, h, -d / 2, d / 2, tone);
  k.box('timber', -w / 2 + 0.05, w / 2 - 0.05, h - 0.12, h - 0.035, -d / 2 + 0.05, d / 2 - 0.05, shade(tone, 0.75));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('timber', sx * (w / 2 - 0.07) - 0.03, sx * (w / 2 - 0.07) + 0.03, 0, h - 0.12, sz * (d / 2 - 0.07) - 0.03, sz * (d / 2 - 0.07) + 0.03, shade(tone, 0.7));
}
/** Kartondoboz, néha félig nyitva. */
function carton(k: LoftKit, x: number, y: number, z: number, yaw: number, w: number, h: number, d: number, tone: number, open = false): void {
  k.at({ x, y, z, yaw });
  k.box('card', -w / 2, w / 2, 0, h, -d / 2, d / 2, tone);
  if (open) for (const s of [-1, 1]) k.bar('card', [0, h, (s * d) / 2], [0, h + 0.09, s * (d / 2 + 0.08)], w * 0.96, 0.006, shade(tone, 1.1));
  else k.box('card', -w / 2 - 0.004, w / 2 + 0.004, h - 0.06, h + 0.004, -d / 2 - 0.004, d / 2 + 0.004, shade(tone, 0.85));
  k.box('linen', -w * 0.2, w * 0.2, h * 0.35, h * 0.62, d / 2, d / 2 + 0.003, 0xb8b09a);
}
/** Hengeres cső két pont közt. */
function round(k: LoftKit, from: P3, to: P3, r: number, color: number, sides = 12): void {
  const [ax, ay, az] = from, [bx, by, bz] = to, dx = bx - ax, dy = by - ay, dz = bz - az, length = Math.hypot(dx, dy, dz);
  const g = new CylinderGeometry(r, r, length, sides, Math.max(1, Math.round(length / 2)));
  if (Math.abs(dx) >= Math.max(Math.abs(dy), Math.abs(dz))) g.rotateZ(-Math.PI / 2 + Math.atan2(dy, Math.abs(dx)) * Math.sign(dx)); else if (Math.abs(dz) >= Math.abs(dy)) g.rotateX(Math.PI / 2 - Math.atan2(dy, dz));
  k.at({ x: 0, z: 0, yaw: 0 });
  k.add('iron', g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), color, [Math.PI * 2 * r, length]);
}

/** A tábla és az akasztók helye a felvételi folyosó északi falán; a bányászfotó hátterével egyezik (SPEC-4 8.3). */
export const TAG_BOARD = {
  x: O.board.x, y: O.board.y, z: IZ0, columns: TAGS.columns, rows: TAGS.rows, dx: 0.17, dy: 0.178, w: 1.04, h: 0.98, /** Az első kampó ennyivel van a tábla teteje alatt. */ first: 0.09, from: TAGS.from,
  painted: TAGS.missing - TAGS.from, ribbons: TAGS.ribbons.map((n) => n - TAGS.from), /** Névtábla a kampó alatt. */ plate: { w: 0.156, h: 0.05, drop: 0.062 },
};
const EMPTY: readonly number[] = [TAG_BOARD.painted, ...TAG_BOARD.ribbons];
/** Az `i`-edik kampó helye a táblán, a tábla aljának közepétől. */
export const hookAt = (i: number): [number, number] => [((i % TAG_BOARD.columns) - (TAG_BOARD.columns - 1) / 2) * TAG_BOARD.dx, TAG_BOARD.h - TAG_BOARD.first - Math.floor(i / TAG_BOARD.columns) * TAG_BOARD.dy];
/** Az `i`-edik lámpa helye a szekrényben, a szekrény aljának közepétől. */
export const rackAt = (i: number): [number, number, number] => { const { w, h } = O.rack, { columns, rows } = TAG_BOARD; return [(((i % columns) + 0.5) / columns - 0.5) * w, (rows - 1 - Math.floor(i / columns)) * (h / rows), 0.09]; };
/** A kulcsszekrény kampói, a szekrény aljának közepétől; szemből nézve balról jobbra, fentről lefelé. */
export const keyHookAt = (i: number): [number, number] => { const { w, h, columns, rows } = M.keys; return [(((i % columns) + 0.5) / columns - 0.5) * w * 0.94, h - 0.12 - Math.floor(i / columns) * (h / rows) * 0.96]; };

/** Sárgaréz biléta a kampón. */
function tag(k: LoftKit, i: number): void {
  const [x, y] = hookAt(i);
  k.add('iron', new CylinderGeometry(0.024, 0.024, 0.003, 18).rotateX(Math.PI / 2).rotateZ(k.rnd() * 0.6 - 0.3).translate(x, y - 0.026, 0.05), shade(0xc8a860, 0.75 + k.rnd() * 0.5), [0.1, 0.1]);
}
/** Fejlámpa a szekrényben: telep, rajta a lámpafej. */
function rackLamp(k: LoftKit, x: number, y: number, z: number): void {
  k.box('leather', x - 0.038, x + 0.038, y, y + 0.115, z - 0.03, z + 0.03, 0x5d564f); k.box('iron', x - 0.04, x + 0.04, y + 0.1, y + 0.128, z - 0.032, z + 0.032, 0x8f897e);
  k.add('gloss', new CylinderGeometry(0.034, 0.028, 0.042, 14).rotateX(Math.PI / 2).translate(x, y + 0.166, z + 0.03), DARK);
  k.add('gloss', new CylinderGeometry(0.028, 0.028, 0.004, 14).rotateX(Math.PI / 2).translate(x, y + 0.166, z + 0.052), 0xaeb4ae);
}
/** Nyitott könyv: a jobb lapjára a `labels.ts` teszi az írást. */
function openBook(k: LoftKit, id: 'lampBook' | 'guardBook' | 'eventLog', color: number): void {
  const { page: w } = M.books, d = w / PAGE_ASPECT, { x, y, z, yawDeg } = M.books[id];
  k.at({ x, y, z, yaw: yawDeg });
  k.box('leather', -w - 0.012, w + 0.012, 0, 0.006, -d / 2 - 0.012, d / 2 + 0.012, color);
  for (const s of [-1, 1]) k.box('linen', s > 0 ? 0.003 : -w, s > 0 ? w : -0.003, 0.006, 0.02, -d / 2, d / 2, 0xcfc3a2);
}

/** Ami ma más, mint 1986-ban: szalag a halottak kampóján, és a lehullott vakolat. */
export function furnishToday(k: LoftKit): void {
  const B = TAG_BOARD;
  k.at({ x: B.x, y: B.y, z: B.z, yaw: 0 });
  // Hurok és két lelógó szár.
  for (const i of B.ribbons) for (const s of [-1, 1]) { const [x, y] = hookAt(i); k.bar('linen', [x, y + 0.004, 0.056], [x + s * 0.02, y - 0.058, 0.05], 0.014, 0.003, 0x0b0a0b); }
  // Lehullott vakolat és szemét a sarkokban.
  for (let i = 0; i < 90; i++) {
    const wall = k.rnd(), x = wall < 0.5 ? 286.9 + k.rnd() * 0.35 : 287 + k.rnd() * 3.2, z = wall < 0.5 ? IZ0 + k.rnd() * 7 : IZ0 + k.rnd() * 0.4, r = 0.01 + k.rnd() ** 3 * 0.05;
    k.at({ x, z, yaw: k.rnd() * 360 }); k.box('rock', -r, r, 0, r * 0.6, -r * 0.8, r * 0.8, shade(0xc8c2b0, 0.6 + k.rnd() * 0.4));
  }
}
/** Ami csak 1986-ban volt meg: a két halott bilétája még a helyén. */
export function furnishPast(k: LoftKit): void {
  k.at({ x: TAG_BOARD.x, y: TAG_BOARD.y, z: TAG_BOARD.z, yaw: 0 });
  for (const i of TAG_BOARD.ribbons) tag(k, i);
}

/** Az üzemépület földszintje: a folyosó, a lámpakamra, az őrszoba és a lépcső. */
export function furnishPlant(k: LoftKit): void {
  sash(k, W.lamps, P.z1 - 0.2, 2, 2, 5); sash(k, W.guard, P.z1 - 0.2, 3, 2);
  for (const w of [W.lamps, W.guard]) windowTrim(k, w, IZ1, -1, P.wall - 0.23, TRIM);
  casing(k, 'mine-front', P.wall, PAINT); casing(k, 'mine-lamps', P.partition, PAINT); casing(k, 'mine-guard', P.partition, PAINT);
  k.at({ x: 0, z: 0, yaw: 0 });
  for (const b of stairBoxes()) { k.boxOf('rock', { ...b, y0: Math.max(0, b.y1 - 0.4) }, 0xb7b1a6); k.box('iron', b.x0 - 0.004, b.x0 + 0.03, b.y1 - 0.03, b.y1 + 0.003, S.z0, S.z1, RUST); }
  round(k, [S.x0 + 0.2, 0.98, S.z0 + 0.09], [S.x1, P.upper + 0.95, S.z0 + 0.09], 0.02, IRON);
  issueWindow(k);
  powerBoard(k);
  // A bilétatábla. A szalag és a halottak bilétája korszakonként más: `furnishToday`, `furnishPast`.
  const B = TAG_BOARD;
  k.at({ x: B.x, y: B.y, z: B.z, yaw: 0 });
  k.box('timber', -B.w / 2, B.w / 2, 0, B.h, 0.002, 0.03, 0x7c6a54);
  for (const s of [-1, 1]) { k.box('timber', s * (B.w / 2 + 0.02) - 0.02, s * (B.w / 2 + 0.02) + 0.02, -0.02, B.h + 0.02, 0, 0.045, 0x54483a); k.box('timber', -B.w / 2, B.w / 2, s > 0 ? B.h : -0.03, s > 0 ? B.h + 0.03 : 0, 0, 0.045, 0x54483a); }
  for (let i = 0; i < B.columns * B.rows; i++) {
    const [x, y] = hookAt(i);
    k.bar('iron', [x, y, 0.03], [x, y + 0.012, 0.06], 0.007, 0.007, 0x9a948a);
    if (!EMPTY.includes(i)) tag(k, i);
    k.box('linen', x - B.plate.w / 2, x + B.plate.w / 2, y - B.plate.drop - B.plate.h, y - B.plate.drop, 0.03, 0.032, 0xb8b09a);
  }
  // Az óra: fél kettőkor állt meg, mint a képen.
  k.at({ x: O.clock.x, y: O.clock.y, z: IZ0, yaw: 0 });
  k.add('gloss', new CylinderGeometry(0.185, 0.185, 0.07, 32).rotateX(Math.PI / 2).translate(0, 0, 0.035), 0x2c2a28);
  k.add('linen', new CylinderGeometry(O.clock.radius, O.clock.radius, 0.004, 32).rotateX(Math.PI / 2).translate(0, 0, 0.073), 0xcfc8b4);
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, r = 0.14; k.box('leather', Math.sin(a) * r - 0.005, Math.sin(a) * r + 0.005, Math.cos(a) * r - 0.013, Math.cos(a) * r + 0.013, 0.074, 0.077, 0x15110e); }
  const hand = (turn: number, length: number, w: number) => k.bar('leather', [0, 0, 0.08], [Math.sin(turn * Math.PI * 2) * length, Math.cos(turn * Math.PI * 2) * length, 0.08], w, 0.004, 0x15110e);
  hand(1.5 / 12, 0.085, 0.012); hand(0.5, 0.13, 0.008);
  // A lámpaszekrény: harminc rekesz, mint a táblán. A 317-esé üres.
  const R0 = O.rack, cw = R0.w / B.columns, ch = R0.h / B.rows;
  k.at({ x: R0.x, y: R0.y, z: IZ0, yaw: 0 });
  k.box('timber', -R0.w / 2, R0.w / 2, 0, R0.h, 0.002, 0.016, 0x4b5a50);
  for (let i = 0; i <= B.columns; i++) { const x = -R0.w / 2 + i * cw, e = i % B.columns ? 0.005 : 0.013; k.box('timber', x - e, x + e, 0, R0.h, 0.016, R0.depth, 0x58685d); }
  for (let i = 0; i <= B.rows; i++) k.box('timber', -R0.w / 2 - 0.013, R0.w / 2 + 0.013, i * ch - 0.022, i * ch, 0.004, R0.depth + 0.004, 0x64756a);
  for (let i = 0; i < B.columns * B.rows; i++) if (i !== B.painted) { const [x, y, z] = rackAt(i); rackLamp(k, x, y, z); }
  // A kulcsszekrény: üres kampók, nyitva hagyott ajtó.
  const Q = M.keys;
  k.at({ x: P.lampRoom - P.partition / 2, y: Q.y, z: Q.z, yaw: -90 });
  k.box('timber', -Q.w / 2, Q.w / 2, 0, Q.h, 0.001, 0.014, 0x7d8b7c);
  for (const s of [-1, 1]) { k.box('timber', s * (Q.w / 2) - 0.012, s * (Q.w / 2) + 0.012, 0, Q.h, 0, Q.depth, 0x5f6e61); k.box('timber', -Q.w / 2 - 0.012, Q.w / 2 + 0.012, s > 0 ? Q.h : -0.02, s > 0 ? Q.h + 0.02 : 0, 0, Q.depth, 0x5f6e61); }
  for (let i = 0; i < Q.columns * Q.rows; i++) { const [x, y] = keyHookAt(i); k.bar('iron', [x, y, 0.014], [x, y - 0.004, 0.036], 0.005, 0.005, 0xa49c8c); k.bar('iron', [x, y - 0.004, 0.036], [x, y + 0.012, 0.042], 0.005, 0.005, 0xa49c8c); }
  k.at({ x: P.lampRoom - P.partition / 2 - Q.depth, y: Q.y, z: Q.z - Q.w / 2, yaw: -90 - 105 });
  k.box('timber', 0, Q.w, 0, Q.h, -0.009, 0.009, 0x6b7a6c); k.box('timber', 0.05, Q.w - 0.05, 0.05, Q.h - 0.05, 0.009, 0.013, 0x748475); k.ball('iron', Q.w - 0.03, Q.h / 2, 0.02, 0.012, IRON);
  // Pad a folyosón, fölötte ruhafogas elhagyott kabáttal.
  k.at({ x: 290.12, z: -14.7, yaw: -90 });
  k.box('timber', -0.75, 0.75, 0.42, 0.46, -0.16, 0.16, OLD);
  for (const s of [-0.62, 0.62]) k.box('timber', s - 0.03, s + 0.03, 0, 0.42, -0.14, 0.14, shade(OLD, 0.7));
  k.box('timber', -0.8, 0.8, 1.68, 1.78, -0.18, -0.155, shade(OLD, 0.8));
  for (let i = 0; i < 6; i++) k.bar('iron', [-0.65 + i * 0.26, 1.72, -0.155], [-0.65 + i * 0.26, 1.75, -0.08], 0.012, 0.012, IRON);
  k.lathe('linen', 0.13, 0.86, -0.1, [[0.15, 0], [0.13, 0.3], [0.15, 0.62], [0.05, 0.86], [0, 0.88]], 0x4a4a44, 12);

  // A lámpakamra: a nyugati és az északi fal polcain sorban a sisakok és a lámpák.
  const shelf = (x: number, z: number, yaw: number, w: number, seed: number) => {
    k.at({ x, z, yaw });
    for (const s of [-1, 0, 1]) k.box('timber', (s * w) / 2 - 0.02, (s * w) / 2 + 0.02, 0, 2.05, 0, 0.32, shade(PAINT, 0.9));
    for (const y of [0.35, 0.8, 1.25, 1.7]) k.box('timber', -w / 2, w / 2, y - 0.025, y, 0, 0.33, shade(PAINT, 1.05));
    const a = (yaw * Math.PI) / 180, put = (u: number, d: number): [number, number] => [x + Math.cos(a) * u + Math.sin(a) * d, z - Math.sin(a) * u + Math.cos(a) * d];
    const colors = [0xb9ab88, 0xa99a72, 0x7a3a28, 0xc4bca8, 0x8f8a7c];
    for (let row = 0; row < 4; row++) for (let u = -w / 2 + 0.2; u < w / 2 - 0.12; u += row % 2 ? 0.15 : 0.31) {
      if (k.rnd() < 0.07) continue;
      const y = [0.35, 0.8, 1.25, 1.7][row]!, [px, pz] = put(u + (k.rnd() - 0.5) * 0.02, 0.17);
      if (row % 2) capLamp(k, px, y, pz, yaw + (k.rnd() - 0.5) * 8); else helmet(k, px, y, pz, yaw + (k.rnd() - 0.5) * 16, shade(colors[(Math.floor(u * 7) + row + seed + 40) % 5]!, 0.7 + k.rnd() * 0.35));
      k.at({ x, z, yaw });
    }
  };
  shelf(IX0, -13.4, 90, 4.6, 1); shelf(284.95, IZ0, 0, 2.6, 3);
  table(k, 285.7, 0, -11.15, 0, 1.5, 0.7, 0.8, 0x8c7a62);
  openBook(k, 'lampBook', 0x3a4a3e);
  chair(k, 285.6, 0, -11.85, 168);
  k.at({ x: 284, z: -10.75, yaw: 0 });
  for (let i = 0; i < 3; i++) { k.tube('iron', i * 0.36, 0, 0, 0.14, 0.14, 0.44, shade(0x5a6a74, 0.8 + i * 0.12)); k.tube('iron', i * 0.36, 0.44, 0, 0.05, 0.04, 0.05, RUST); }

  // Az őrszoba: asztal az ablaknál, szekrény, pecsétes falinaptár helye, sezlon.
  table(k, 293.3, 0, -10.85, 0, 1.5, 0.72, 0.77, 0x7c654c); chair(k, 293.2, 0, -11.65, 172);
  openBook(k, 'guardBook', 0x5a2c22);
  k.at({ x: 293.3, y: 0.77, z: -10.85, yaw: -6 }); k.tube('gloss', 0.5, 0, 0.1, 0.035, 0.04, 0.09, 0xb7ae98);
  k.at({ x: IX1, z: -14.4, yaw: -90 });
  k.box('timber', -0.55, 0.55, 0, 1.95, 0, 0.5, 0x6d6250); for (const s of [-1, 1]) { k.box('timber', s * 0.27 - 0.25, s * 0.27 + 0.25, 0.08, 1.88, 0.5, 0.52, 0x7a6e5a); k.ball('iron', s * 0.06, 1, 0.535, 0.016, IRON); }
  k.at({ x: 292.2, z: -16, yaw: 0 });
  k.box('timber', -0.95, 0.95, 0.12, 0.3, -0.36, 0.36, 0x5d4c3a); k.box('linen', -0.94, 0.94, 0.3, 0.45, -0.35, 0.35, 0x59604f); k.box('linen', -0.9, -0.55, 0.45, 0.55, -0.28, 0.28, 0x8d8673);
  for (const x of [-0.85, 0.85]) k.box('timber', x - 0.04, x + 0.04, 0, 0.12, -0.3, 0.3, DARK);
  // Fűtőtestek, csövek és lámpaburák: a hidegben egyik sem jár.
  const radiator = (x: number, z: number, yaw: number, y = 0) => { k.at({ x, y, z, yaw }); for (let i = 0; i < 9; i++) k.box('iron', -0.36 + i * 0.09, -0.3 + i * 0.09, 0.12, 0.72, 0.05, 0.17, 0xa9a694); };
  radiator(293.3, IZ1, 180); radiator(290.12 - 3.2, -11.3, 90); radiator(294.6, IZ1, 180, P.upper);
  round(k, [287.05, 2.86, IZ0 + 0.1], [287.05, 2.86, IZ1 - 0.1], 0.035, 0x8b8778); round(k, [287.2, 2.86, IZ0 + 0.1], [287.2, 2.86, IZ1 - 0.1], 0.024, RUST);
  for (const [x, z, y] of [[288.6, -12.2, 3], [288.6, -15.6, 3], [285, -13.6, 3], [293.6, -13.2, 3], [293.5, -13.4, P.upperCeiling]] as const) pendant(k, x, y, z);
}

/** A diszpécserszoba az emeleten: hosszú pult az ablaknál, falitérkép, irattartó. A gépek a 4. fejezet rejtvényeihez tartoznak. */
export function furnishDispatch(k: LoftKit): void {
  sash(k, W.dispatch, P.z1 - 0.2, 5, 1); windowTrim(k, W.dispatch, IZ1, -1, P.wall - 0.23, TRIM); casing(k, 'mine-dispatch', P.partition, 0x54604f);
  const y = P.upper;
  // Vezérlőpult: ferde lap műszerekkel és kapcsolókkal. Nem kap áramot.
  k.at({ x: 292.6, y, z: -10.75, yaw: 0 });
  k.box('iron', -1.15, 1.15, 0, 0.72, -0.28, 0.36, 0x6f7a70);
  k.box('iron', -1.18, 1.18, 0.72, 0.76, -0.42, 0.38, 0x59635a);
  for (let i = 0; i < 6; i++) {
    const x = -0.95 + i * 0.38;
    k.add('gloss', new CylinderGeometry(0.075, 0.075, 0.02, 20).rotateX(-0.25).translate(x, 0.775, 0.16), 0x22211f); k.add('linen', new CylinderGeometry(0.064, 0.064, 0.004, 20).rotateX(-0.25).translate(x, 0.787, 0.157), 0xb9b39e);
    for (const s of [-0.06, 0.06]) { k.tube('iron', x + s, 0.76, -0.08, 0.012, 0.012, 0.02, 0xa49c8c, 8); k.bar('gloss', [x + s, 0.775, -0.08], [x + s, 0.81, -0.095], 0.01, 0.01, 0x201e1c); }
    k.add('gloss', new SphereGeometry(0.014, 10, 8).translate(x, 0.768, -0.24), i % 3 ? 0x5a1612 : 0x174a26);
  }
  // Kagylós telefon.
  k.at({ x: 293.95, y: y + 0.765, z: -10.75, yaw: 170 });
  k.lathe('gloss', 0, 0, 0, [[0.11, 0], [0.105, 0.05], [0.05, 0.1], [0, 0.1]], 0x171513, 16); k.bar('gloss', [-0.11, 0.125, -0.01], [0.11, 0.125, -0.01], 0.032, 0.026, 0x171513); for (const s of [-0.1, 0.1]) k.ball('gloss', s, 0.112, -0.01, 0.03, 0x171513, 0.8);
  k.at({ x: 294, y, z: -10.75, yaw: 0 }); k.box('iron', -0.22, 0.25, 0, 0.72, -0.26, 0.34, 0x667067); k.box('iron', -0.24, 0.27, 0.72, 0.76, -0.4, 0.36, 0x59635a);
  // Az asztalon az eseménynapló és a lefelé fordított lámpa; hajlított nyaka a falnál álló talpból indul.
  openBook(k, 'eventLog', 0x2f3b34);
  const D = M.desk; k.at({ x: D.x, y: 0, z: D.z, yaw: 0 });
  k.tube('gloss', 0.26, 4.09, 0, 0.085, 0.075, 0.025, 0x2d3a33, 20);
  const neck: P3[] = [[0.26, 4.11, 0], [0.27, 4.42, 0], [0.235, 4.57, 0], [0.14, 4.64, 0], [0, 4.625, 0]]; for (let i = 1; i < neck.length; i++) k.bar('iron', neck[i - 1]!, neck[i]!, 0.013, 0.013, 0x8a8478);
  const bell = [[0.105, 0], [0.1, 0.015], [0.045, 0.075], [0.022, 0.1]] as const; k.lathe('gloss', 0, D.y - 0.025, 0, [...bell, [0, 0.102]], 0x33463b, 22); shadeInside(k, 'gloss', D.y - 0.025, bell, 0xd8d4c4);
  // A falitérkép kerete a nyugati falon, iratszekrény, polc a szalagokkal és dossziékkal.
  k.at({ x: P.upperFrom + P.wall, y: y + 0.9, z: -13.1, yaw: 90 });
  k.box('timber', -1.1, 1.1, 0, 1.5, 0, 0.025, 0x6b5a45); k.box('linen', -1.05, 1.05, 0.05, 1.45, 0.025, 0.03, 0xa69c80);
  for (const s of [-1, 1]) k.box('timber', s * 1.08 - 0.025, s * 1.08 + 0.025, -0.02, 1.52, 0.02, 0.045, 0x4a3d2f);
  k.at({ x: IX1, y, z: -13.6, yaw: -90 });
  for (let i = 0; i < 2; i++) for (let d = 0; d < 4; d++) { const x = -0.26 + i * 0.52; k.box('iron', x - 0.24, x + 0.24, 0.03 + d * 0.32, 0.33 + d * 0.32, 0, 0.55, shade(0x68756a, 0.9 + k.rnd() * 0.15)); k.box('iron', x - 0.06, x + 0.06, 0.2 + d * 0.32, 0.215 + d * 0.32, 0.55, 0.575, 0xa49c8c); }
  k.at({ x: 292.3, y, z: P.stairs + P.partition / 2, yaw: 0 });
  for (const h of [0.4, 0.8, 1.2, 1.6]) k.box('timber', -0.8, 0.8, h - 0.025, h, 0, 0.3, 0x74634e);
  for (const s of [-0.8, 0.8]) k.box('timber', s - 0.02, s + 0.02, 0, 1.75, 0, 0.3, 0x65553f);
  const V = M.tapes;
  for (let m = 0; m < V.months - 1; m++) for (let i = 0; i < V.each; i++) { const x = V.from + (m + 0.14 + i * 0.215) * V.step, tall = 0.2 + k.rnd() * 0.006; k.box('card', x, x + 0.0255, 1.2, 1.2 + tall, 0.05 + k.rnd() * 0.02, 0.262, shade(i % 4 === 3 ? 0x6b4a38 : 0x9a8c6c, 0.8 + k.rnd() * 0.35)); }
  for (const h of [0.4, 0.8]) for (let x = -0.72; x < 0.7; x += 0.075) if (k.rnd() < 0.72) k.box('card', x - 0.03, x + 0.03, h, h + 0.29 + k.rnd() * 0.03, 0.03, 0.27, shade([0x8b7a5a, 0x5d4a3a, 0x54604f, 0x6f3c30][Math.floor(k.rnd() * 4)]!, 0.8 + k.rnd() * 0.4));
  // A felfordult szék helyett csak egy karosláda: a pecsét feltörése óta járt itt valaki.
  carton(k, 294.6, y, -16, 12, 0.44, 0.3, 0.34, 0xa89878, true);
}

/** A feltört ólompecsét az emeleti ajtón. A tokon maradt füle: horganyzott lemez, karika, és az elvágott drót a rajta lógó ólommal. */
export function doorSeal(k: LoftKit): void {
  const d = M.doors.find((x) => x.id === 'mine-dispatch')!, z = d.z - P.partition / 2 - 0.012;
  // Az ajtó síkjában, a lépcsőház felé nézve: a helyi +Z a játékos felé mutat.
  k.at({ x: d.x - d.width / 2 - 0.034, y: P.upper + SEAL_Y, z, yaw: 180 });
  sealLug(k, 0);
  // A drót két szála a karikából lóg, összesodorva fut az ólomba; az egyik vége elvágva szétáll.
  const wire = (points: readonly P3[]) => points.forEach((p, i) => { if (i) k.bar('gloss', points[i - 1]!, p, 0.0042, 0.0042, WIRE); });
  wire([[0.008, -0.012, 0.022], [0.014, -0.05, 0.02], [0.002, -0.085, 0.018], [0.004, -0.115, 0.016]]);
  wire([[-0.008, -0.012, 0.022], [-0.012, -0.05, 0.016], [0.006, -0.085, 0.014], [0.002, -0.115, 0.014]]);
  wire([[0.002, -0.118, 0.018], [-0.02, -0.142, 0.028], [-0.034, -0.138, 0.036]]);
  k.add('gloss', new CylinderGeometry(0.023, 0.023, 0.011, 20).rotateX(Math.PI / 2).translate(0.003, -0.136, 0.014), 0x7b7f87);
  k.add('gloss', new TorusGeometry(0.016, 0.0022, 6, 20).translate(0.003, -0.136, 0.0195), 0x4a4d54);
  k.box('gloss', -0.006, 0.012, -0.138, -0.134, 0.0195, 0.0212, 0x4a4d54);
}
/** A pecsét másik füle az ajtólapon, a lap saját terében (a zsanértól a kilincs felé, a lépcsőház felőli oldalon). */
export function leafSeal(k: LoftKit): void {
  const d = M.doors.find((x) => x.id === 'mine-dispatch')!;
  k.at({ x: d.width - 0.066, y: SEAL_Y, z: DOOR.thickness / 2, yaw: 0 });
  sealLug(k, 0);
  // Az elvágott drótcsonk.
  k.bar('gloss', [0.004, -0.012, 0.022], [0.016, -0.034, 0.03], 0.0042, 0.0042, WIRE); k.bar('gloss', [0.016, -0.034, 0.03], [0.012, -0.056, 0.038], 0.0042, 0.0042, WIRE);
}
const SEAL_Y = 1.58, WIRE = 0xd8d2c4;
function sealLug(k: LoftKit, z: number): void {
  k.box('gloss', -0.024, 0.024, -0.042, 0.042, z, z + 0.003, 0x5f6663);
  for (const y of [-0.031, 0.031]) k.ball('gloss', 0, y, z + 0.003, 0.0055, 0x3c403e, 1, 8);
  k.add('gloss', new TorusGeometry(0.013, 0.0032, 8, 18).rotateX(0.5).translate(0, 0.002, z + 0.0145), 0xa5aaa6);
}

/** Gábor konténere. Az íróasztal és a szék letöltött modell. */
export function furnishContainer(k: LoftKit): void {
  sash(k, W.container, C.z0 + 0.03, 2, 1, 0, 0xb9bcb4); windowTrim(k, W.container, C.z0 + C.wall, 1, 0.001, 0xb9bcb4);
  const inX1 = C.x1 - C.wall, inZ1 = C.z1 - C.wall, inX0 = C.x0 + C.wall;
  // Vaskályha: a rácsán kilátszik a tűz, a füstcsöve a tetőn megy ki.
  const { x, z } = stove;
  k.at({ x, z, yaw: -90 });
  k.box('iron', -0.21, 0.21, 0.12, 0.66, -0.2, 0.2, 0x4b4643); k.box('iron', -0.24, 0.24, 0.66, 0.69, -0.23, 0.23, 0x3b3735);
  for (const sx of [-0.17, 0.17]) for (const sz of [-0.16, 0.16]) k.box('iron', sx - 0.02, sx + 0.02, 0, 0.12, sz - 0.02, sz + 0.02, DARK);
  k.box('iron', -0.15, 0.15, 0.5, 0.6, 0.2, 0.22, 0x5a5450); k.box('iron', -0.15, 0.15, 0.2, 0.26, 0.2, 0.22, 0x5a5450); for (const s of [-1, 1]) k.box('iron', s * 0.14 - 0.02, s * 0.14 + 0.02, 0.26, 0.5, 0.2, 0.22, 0x5a5450);
  for (let i = -2; i <= 2; i++) k.box('iron', i * 0.045 - 0.007, i * 0.045 + 0.007, 0.26, 0.5, 0.208, 0.22, DARK);
  k.lathe('iron', 0, 0.69, 0.02, [[0.09, 0], [0.1, 0.1], [0.1, 0.11], [0.02, 0.17], [0, 0.17]], 0x6a6f78, 16);
  k.tube('iron', 0, 0.69, -0.14, 0.055, 0.055, 2.6, 0x55504c); k.tube('iron', 0, 3.2, -0.14, 0.1, 0.03, 0.1, 0x55504c);
  k.at({ x: 291.62, z: 14.08, yaw: 5 }); for (let i = 0; i < 9; i++) k.add('timber', new CylinderGeometry(0.045, 0.05, 0.42, 8).rotateX(Math.PI / 2).translate(-0.2 + (i % 4) * 0.105 + (i > 3 ? 0.05 : 0), 0.05 + Math.floor(i / 4) * 0.09, 0), shade(0x9a7c58, 0.7 + k.rnd() * 0.5), [0.3, 0.42]);
  // Iratosdobozok a nyugati végében, a kulcstábla a hátsó falon.
  k.at({ x: inX0, z: 13.7, yaw: 90 });
  for (const h of [0.55, 1.15, 1.75]) k.box('iron', -0.6, 0.6, h - 0.02, h, 0.01, 0.42, 0x7c837c); for (const s of [-0.6, 0.6]) for (const d of [0.03, 0.4]) k.box('iron', s - 0.015, s + 0.015, 0, 1.95, d - 0.015, d + 0.015, 0x7c837c);
  for (const h of [0, 0.55, 1.15, 1.75]) for (let u = -0.4; u < 0.5; u += 0.4) if (k.rnd() < 0.86) carton(k, inX0 + 0.22, h, 13.7 - u, 90 + (k.rnd() - 0.5) * 8, 0.36, 0.26 + k.rnd() * 0.1, 0.32, shade(0xb39c78, 0.75 + k.rnd() * 0.35), k.rnd() < 0.2);
  carton(k, 289.9, 0, 14.08, 8, 0.42, 0.32, 0.34, 0xa58e6a, true); carton(k, 290.4, 0, 14.12, -5, 0.4, 0.3, 0.32, 0x7d6a4c);
  k.at({ x: 290.75, y: 1.25, z: inZ1, yaw: 180 });
  k.box('timber', -0.3, 0.3, 0, 0.42, 0.002, 0.025, 0x8b7458);
  for (let i = 0; i < 10; i++) {
    const u = -0.23 + (i % 5) * 0.115, v = i < 5 ? 0.33 : 0.15;
    k.bar('iron', [u, v, 0.025], [u, v + 0.008, 0.05], 0.006, 0.006, 0xb0a898);
    if (i === 7 || i === 3) continue;
    k.add('iron', new TorusGeometry(0.013, 0.003, 6, 14).translate(u, v - 0.012, 0.045), 0xa89a78, [0.08, 0.02]); k.box('iron', u - 0.004, u + 0.004, v - 0.08, v - 0.025, 0.042, 0.048, 0xa89a78); k.box('iron', u, u + 0.014, v - 0.078, v - 0.062, 0.043, 0.047, 0xa89a78);
  }
  // Fogas a kabátnak, szeméttel teli vödör, gumiszőnyeg az ajtónál, a neoncső foglalata.
  k.at({ x: inX1, y: 1.6, z: 12.75, yaw: -90 }); k.box('timber', -0.3, 0.3, 0, 0.08, 0.002, 0.025, 0x8b7458); for (const s of [-0.2, 0, 0.2]) k.bar('iron', [s, 0.04, 0.02], [s, 0.07, 0.08], 0.01, 0.01, 0xb0a898);
  k.at({ x: 291.75, z: 12.75, yaw: 0 }); k.box('leather', -0.4, 0.4, 0.001, 0.012, -0.25, 0.3, 0x34322e);
  const { neon: N } = M; k.at({ x: N.x, y: C.ceiling, z: N.z, yaw: 0 }); k.box('iron', -N.length / 2 - 0.05, N.length / 2 + 0.05, -0.05, 0, -0.05, 0.05, 0xc9ccc6);
}

/** A kompresszorház: a gép, a légtartály és a csőhíd vége. */
export function furnishCompressor(k: LoftKit): void {
  casing(k, 'mine-compressor', K.wall, PAINT);
  k.at({ x: 319.4, z: 2.9, yaw: 90 });
  k.box('rock', -0.6, 0.6, 0, 0.22, -0.95, 0.95, 0x9b958a);
  k.add('iron', new CylinderGeometry(0.42, 0.42, 1.5, 24).rotateX(Math.PI / 2).translate(0, 0.78, 0), 0x4f6a5c, [2.6, 1.5]);
  for (const s of [-1, 1]) k.add('iron', new SphereGeometry(0.42, 20, 12).scale(1, 1, 0.35).translate(0, 0.78, s * 0.75), 0x4a6256, [2.6, 0.6]);
  k.box('iron', -0.28, 0.28, 1.15, 1.6, -0.35, 0.3, 0x5b5f58); for (let i = 0; i < 7; i++) k.box('iron', -0.31, 0.31, 1.2 + i * 0.05, 1.215 + i * 0.05, -0.38, 0.33, 0x77736a);
  k.add('iron', new TorusGeometry(0.34, 0.045, 10, 32).rotateY(Math.PI / 2).translate(-0.44, 1.32, 0.55), RUST, [2.1, 0.28]);
  for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; k.bar('iron', [-0.44, 1.32, 0.55], [-0.44, 1.32 + Math.sin(a) * 0.33, 0.55 + Math.cos(a) * 0.33], 0.035, 0.03, RUST); }
  // A csővég: térdmagasságból jön ki a tetőről, rajta kerekes szelep.
  const px = 318.4, pz = K.z0 + K.wall + 0.18;
  round(k, [px, 0.55, pz], [px, K.ceiling, pz], M.bridge.radius * 0.8, 0x7b6f64, 18);
  round(k, [px, 0.7, pz], [px, 0.7, pz + 0.38], M.bridge.radius * 0.7, 0x7b6f64, 18);
  k.at({ x: px, y: 0.7, z: pz + 0.38, yaw: 0 }); k.add('iron', new CylinderGeometry(0.15, 0.15, 0.035, 20).rotateX(Math.PI / 2), 0x6a5c50, [0.9, 0.1]);
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; k.add('iron', new CylinderGeometry(0.013, 0.013, 0.02, 6).rotateX(Math.PI / 2).translate(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.025), 0x9a8f80); }
  k.at({ x: px, y: 1.45, z: pz + 0.16, yaw: 0 }); k.add('iron', new TorusGeometry(0.12, 0.012, 8, 24).translate(0, 0, 0.08), 0x8a2f22, [0.7, 0.08]); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; k.bar('iron', [0, 0, 0.08], [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.08], 0.014, 0.012, 0x8a2f22); }
  k.add('iron', new CylinderGeometry(0.02, 0.02, 0.12, 10).rotateX(Math.PI / 2).translate(0, 0, 0.03), IRON);
  table(k, 317.2, 0, 3.45, 0, 1.1, 0.45, 0.78, 0x6d5a46);
  k.at({ x: 317, y: 0.78, z: 3.45, yaw: 20 }); k.box('iron', -0.16, 0.16, 0, 0.13, -0.09, 0.09, 0x6b3a2a); k.bar('iron', [0.3, 0.012, -0.05], [0.56, 0.012, 0.06], 0.03, 0.012, IRON);
  for (let i = 0; i < 3; i++) { k.at({ x: 320.35, z: 0.55 + i * 0.42, yaw: i * 40 }); k.tube('iron', 0, 0, 0, 0.17, 0.17, 0.5 - i * 0.06, shade(0x6a4c3a, 0.8 + i * 0.15)); }
}

/** Ami a szabad ég alatt áll: aknatorony, csőhíd, sínek, kapu, kerítés, lámpaoszlop, ajtók előtti fokok. */
export function furnishYard(k: LoftKit): void {
  const o: P3 = [T.x, L, T.z], h = T.height;
  // Az aknatorony: négy láb, rácsozás, fent két kötéltárcsa, hátul a támasz.
  const leg = (sx: number, sz: number, t: number): P3 => { const r = T.base + (T.top - T.base) * t; return [o[0] + sx * r, L + h * t, o[2] + sz * r]; };
  k.at({ x: 0, z: 0, yaw: 0 });
  const around = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const, floors = 6;
  for (const [sx, sz] of around) k.bar('iron', leg(sx, sz, 0), leg(sx, sz, 1), 0.24, 0.24, RUST);
  for (let i = 0; i < floors; i++) for (let s = 0; s < 4; s++) {
    const [ax, az] = around[s]!, [bx, bz] = around[(s + 1) % 4]!, t0 = i / floors, t1 = (i + 1) / floors;
    k.bar('iron', leg(ax, az, t1), leg(bx, bz, t1), 0.14, 0.14, shade(RUST, 0.9));
    if (i || s !== 2) { k.bar('iron', leg(ax, az, t0), leg(bx, bz, t1), 0.08, 0.08, shade(RUST, 0.8)); k.bar('iron', leg(bx, bz, t0), leg(ax, az, t1), 0.08, 0.08, shade(RUST, 0.8)); }
  }
  k.box('iron', o[0] - 1.7, o[0] + 1.7, L + h, L + h + 0.18, o[2] - 1.7, o[2] + 1.7, shade(RUST, 0.7));
  for (const s of [-0.55, 0.55]) {
    k.add('iron', new TorusGeometry(1.35, 0.08, 8, 36).translate(o[0], L + h + 1.75, o[2] + s), shade(IRON, 0.8), [8, 0.5]);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; k.bar('iron', [o[0], L + h + 1.75, o[2] + s], [o[0] + Math.cos(a) * 1.35, L + h + 1.75 + Math.sin(a) * 1.35, o[2] + s], 0.05, 0.05, IRON); }
  }
  for (const s of [-1.2, 1.2]) k.bar('iron', [o[0], L + h + 0.1, o[2] + s], [o[0], L + h + 2.1, o[2] + s], 0.16, 0.16, RUST);
  for (const s of [-1, 1]) { k.bar('iron', [o[0] - 0.9, L + h, o[2] + s], [o[0] - 0.9, L + h + 3.3, o[2] + s], 0.12, 0.12, RUST); k.bar('iron', [o[0] - 0.9, L + h + 3.3, o[2] + s], [o[0] + 1.6, L + h + 3.6, o[2] + s], 0.12, 0.12, RUST); k.bar('iron', [o[0] + 1, L + h, o[2] + s * 0.9], [o[0] + 9, L, o[2] + s * 1.6], 0.2, 0.2, RUST); }
  // Az akna szája: beton gallér, rajta hegesztett vaslemez.
  const c = T.collar.half; k.box('rock', o[0] - c, o[0] + c, L, L + T.collar.height, o[2] - c, o[2] + c, 0xa39d92);
  k.box('iron', o[0] - c + 0.12, o[0] + c - 0.12, L + T.collar.height, L + T.collar.height + 0.03, o[2] - c + 0.12, o[2] + c - 0.12, 0x7a5644);
  for (const s of [-0.6, 0.6]) k.box('iron', o[0] - c + 0.05, o[0] + c - 0.05, L + T.collar.height + 0.03, L + T.collar.height + 0.1, o[2] + s - 0.05, o[2] + s + 0.05, 0x6a4c3e);

  // A csőhíd: két cső a bakokon, az üzemépülettől a kompresszorházig.
  const { path, y, radius, gap } = M.bridge;
  for (let i = 1; i < path.length; i++) for (const s of [-1, 1]) {
    const [ax, az] = path[i - 1]!, [bx, bz] = path[i]!, along = ax !== bx, off = (s * gap) / 2;
    // A sarkon a két cső egymás mellett fordul.
    const from: P3 = along ? [ax - 0.2, y, az + off] : [ax - off, y, az + off], to: P3 = along ? [bx - off, y, bz + off] : [bx - off, y, bz + 0.6];
    round(k, from, to, radius * (s < 0 ? 1 : 0.7), s < 0 ? 0x7b6f64 : 0x6a625c, 14);
  }
  k.at({ x: 0, z: 0, yaw: 0 });
  for (const { x, z, along } of M_TRESTLES) for (const s of [-1, 1]) {
    const dx = along === 'z' ? s : 0, dz = along === 'x' ? s : 0;
    k.bar('iron', [x + dx * 0.75, L, z + dz * 0.75], [x + dx * 0.35, y - radius - 0.06, z + dz * 0.35], 0.11, 0.11, RUST);
    if (s > 0) { k.bar('iron', [x - dx * 0.55, y - radius - 0.06, z - dz * 0.55], [x + dx * 0.55, y - radius - 0.06, z + dz * 0.55], 0.12, 0.12, RUST); k.bar('iron', [x - dx * 0.62, L + 1.5, z - dz * 0.62], [x + dx * 0.62, L + 1.5, z + dz * 0.62], 0.07, 0.07, RUST); k.bar('iron', [x - dx * 0.62, L + 1.5, z - dz * 0.62], [x + dx * 0.4, L + 3.6, z + dz * 0.4], 0.05, 0.05, RUST); }
  }
  // Rövid sín talpfákkal, a végén ütközőbak.
  for (const s of [-1, 1]) k.box('iron', R.x0, R.x1, L + 0.03, L + 0.13, R.z + (s * R.gauge) / 2 - 0.025, R.z + (s * R.gauge) / 2 + 0.025, 0x7d7168);
  for (let x = R.x0 + 0.3; x < R.x1; x += 0.72) k.box('timber', x - 0.09, x + 0.09, L, L + 0.06, R.z - 0.52, R.z + 0.52, 0x5f5344);
  const b = R.bumper; for (const s of [-0.3, 0.3]) { k.bar('timber', [b, L, R.z + s], [b, L + 0.85, R.z + s], 0.16, 0.16, 0x6b5c49); k.bar('timber', [b - 0.75, L, R.z + s], [b, L + 0.7, R.z + s], 0.12, 0.12, 0x6b5c49); }
  k.box('timber', b + 0.02, b + 0.16, L + 0.42, L + 0.66, R.z - 0.6, R.z + 0.6, 0x7a6850);

  // A kapu: két beton oszlop, felnyitott sorompó ellensúllyal, a tábla rúdjai.
  const z0 = G.z - G.width / 2, z1 = G.z + G.width / 2;
  for (const z of [z0 - 0.2, z1 + 0.2]) k.box('rock', G.x - 0.2, G.x + 0.2, L, L + 2.3, z - 0.2, z + 0.2, 0xa49e92);
  k.box('iron', G.x - 0.75, G.x - 0.45, L, L + 1.05, z0 - 0.42, z0 - 0.12, 0x8d9086);
  const up = (d: number): P3 => [G.x - 0.6, L + 0.95 + d * Math.sin(1.32), z0 - 0.27 + d * Math.cos(1.32)];
  for (let i = 0; i < 9; i++) k.bar('iron', up(-0.2 + i * 0.6), up(0.4 + i * 0.6), 0.09, 0.06, i % 2 ? 0xc9c3b4 : 0x9c2a1e);
  k.bar('iron', up(-0.75), up(-0.2), 0.24, 0.16, DARK);
  for (const z of [z1 + 0.75, z1 + 2.25]) k.bar('iron', [G.x - 0.35, L, z], [G.x - 0.35, L + 2.55, z], 0.06, 0.06, 0x75786f);
  // Kerítés: betonoszlopok, közöttük drót.
  const F = M.fence, line = (ax: number, az: number, bx: number, bz: number) => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / F.post));
    for (let i = 0; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n; k.box('rock', x - 0.06, x + 0.06, L, L + F.height, z - 0.06, z + 0.06, shade(0x9a958a, 0.8 + k.rnd() * 0.3)); }
    for (let w = 0; w < F.wires; w++) { const y0 = L + 0.35 + (w * (F.height - 0.45)) / (F.wires - 1); k.bar('iron', [ax, y0, az], [bx, y0, bz], F.radius * 2, F.radius * 2, IRON); }
  };
  line(Y.x0, z0 - 0.4, Y.x0, Y.z0); line(Y.x0, z1 + 0.4, Y.x0, Y.z1); line(Y.x0, Y.z0, Y.x1, Y.z0); line(Y.x0, Y.z1, Y.x1, Y.z1); line(Y.x1, Y.z0, Y.x1, Y.z1);
  // A higanygőzlámpa oszlopa.
  k.at({ x: 0, z: 0, yaw: 0 });
  round(k, [lamp.x, L, lamp.z], [lamp.x, L + lamp.height + 0.35, lamp.z], 0.1, 0x7c7f7a, 12); round(k, [lamp.x, L + lamp.height + 0.2, lamp.z], [lamp.x, L + lamp.height + 0.28, lamp.z + lamp.arm], 0.035, 0x7c7f7a, 8);
  k.at({ x: lamp.x, y: L + lamp.height, z: lamp.z + lamp.arm, yaw: 0 }); k.lathe('iron', 0, 0.02, 0, YARD_SHADE, 0x59605a, 20); shadeInside(k, 'iron', 0.02, YARD_SHADE, 0xb9beb4);
  // Küszöbök, a gépház vasajtaja és rácsos ablaka, a konténer talpfái, egy rakás bányafa.
  k.at({ x: 0, z: 0, yaw: 0 }); for (const s of doorSteps()) k.boxOf('rock', s, 0xb3ada0);
  const { pumps: q } = M, z = q.door;
  k.box('iron', q.x0 - 0.06, q.x0 + 0.02, L, 1.9, z - 0.6, z + 0.6, 0x5a4438); k.box('leather', q.x0 - 0.065, q.x0 - 0.055, L + 0.06, 1.84, z - 0.52, z + 0.52, 0x040404);
  for (const y0 of [2.15, 2.75]) k.box('rock', q.x0 - 0.04, q.x0 + 0.02, y0, y0 + 0.06, z - 1.1, z + 1.1, 0x9b958a);
  k.box('gloss', q.x0 - 0.02, q.x0 + 0.02, 2.2, 2.76, z - 1.02, z + 1.02, 0x0b0d0e); for (let i = 0; i < 11; i++) k.bar('iron', [q.x0 - 0.05, 2.18, z - 1 + i * 0.2], [q.x0 - 0.05, 2.78, z - 1 + i * 0.2], 0.018, 0.018, RUST);
  for (const x of [C.x0 + 0.5, 289, 291, C.x1 - 0.5]) k.box('timber', x - 0.12, x + 0.12, L, -0.14, C.z0 + 0.05, C.z1 - 0.05, 0x5a4e40);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 5 - row; i++) k.add('timber', new CylinderGeometry(0.12, 0.13, 3.1, 10).rotateX(Math.PI / 2).translate(278.4 + i * 0.27 + row * 0.135, L + 0.13 + row * 0.235, -13.2 + k.rnd() * 0.2), shade(0x8a745a, 0.75 + k.rnd() * 0.4), [0.8, 3.1]);
  for (const [x, zz] of [[299.2, -16.2], [299.9, -16.6], [299.5, -15.5]] as const) { k.at({ x, y: L, z: zz, yaw: 0 }); k.tube('iron', 0, 0, 0, 0.29, 0.29, 0.88, shade(0x6d4a38, 0.8 + k.rnd() * 0.4)); }
}

/** Az épületek bútorai, amelyeken nem lehet átmenni: ugyanazok a helyek, mint a fenti tárgyaké. */
export function pieceSolids(): { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }[] {
  const box = (x0: number, x1: number, z0: number, z1: number, y0: number, h: number) => ({ x0, x1, z0, z1, y0, y1: y0 + h }), U = P.upper;
  return [
    box(IX0, IX0 + 0.34, -15.7, -11.1, 0, 2.05), box(IX0, 286.25, IZ0, IZ0 + 0.34, 0, 2.05), box(284.95, 286.45, -11.5, -10.8, 0, 0.8), box(285.4, 285.8, -12.05, -11.65, 0, 0.9), box(283.85, 284.9, -10.9, -10.6, 0, 0.5),
    box(O.rack.x - O.rack.w / 2, O.rack.x + O.rack.w / 2, IZ0, IZ0 + O.rack.depth, O.rack.y, O.rack.h),
    box(P.lampRoom, P.lampRoom + 0.3, W.issue.z0, W.issue.z1, W.issue.y0 - 0.05, 0.05), box(289.95, 290.3, -15.45, -13.95, 0, 0.46), box(292.55, 294.05, -11.21, -10.49, 0, 0.77), box(293, 293.4, -11.85, -11.45, 0, 0.9),
    box(IX1 - 0.52, IX1, -14.95, -13.85, 0, 1.95), box(291.25, 293.15, -16.36, -15.64, 0, 0.5),
    box(291.42, 294.27, -11.17, IZ1, U, 0.76), box(IX1 - 0.57, IX1, -14.12, -13.08, U, 1.3), box(291.5, 293.1, P.stairs, P.stairs + 0.36, U, 1.75), box(294.36, 294.84, -16.2, -15.8, U, 0.4),
    box(C.x0, C.x0 + 0.5, 13.08, 14.34, 0, 1.95), box(stove.x - 0.24, stove.x + 0.24, stove.z - 0.25, stove.z + 0.25, 0, 2.3), box(289.68, 290.18, 13.88, 14.34, 0, 0.4), box(290.18, 290.62, 13.9, 14.34, 0, 0.3), box(291.38, 291.85, 13.85, 14.34, 0, 0.3),
    box(318.4, 320.4, 2.3, 3.5, 0, 1.7), box(318.22, 318.58, 0.3, 0.92, 0, 2.7), box(316.65, 317.75, 3.22, 3.7, 0, 0.8), box(320.15, 320.7, 0.35, 1.6, 0, 0.5),
    box(278.25, 279.65, -14.8, -11.5, L, 0.9), box(298.9, 300.2, -16.9, -15.2, L, 0.9), box(G.x - 0.8, G.x - 0.4, G.z - G.width / 2 - 0.45, G.z - G.width / 2 - 0.1, L, 1.1),
  ];
}
/** A letöltött modellek helye. */
export const MINE_MODELS = {
  deskOffice: [{ x: 288.35, y: 0, z: 12.6, yawDeg: 0 }, { x: 295.4, y: P.upper, z: -13.1, yawDeg: -90 }],
  officeChair: [{ x: 288.4, y: 0, z: 13.35, yawDeg: 172 }, { x: 293.2, y: P.upper, z: -11.75, yawDeg: 25 }],
  tapeRecorder: [{ x: M.recorder.x, y: M.recorder.y, z: M.recorder.z, yawDeg: -90 }],
  mineCart: R.carts.map(([x, turn]) => ({ x, y: L + 0.13, z: R.z, yawDeg: 90 + turn })),
} as const;

/** Amit a játékos az üzemben megnézhet vagy átkapcsolhat; a dobozuk a célzáshoz kell. */
export const MINE_SPOTS = ['keyHook', 'lampBook', 'guardBook', 'board', 'eventLog', 'mineMap', 'shelf', 'recorder', 'pumps', 'gateKey', 'floodPlan', 'defector', 'cassette', 'ottoNote', ...SWITCH_IDS.map((id) => `switch:${id}` as const), ...SIGNAL_IDS.map((id) => `signal:${id}` as const)] as const;
export type MineSpot = (typeof MINE_SPOTS)[number];
/** A falra festett jelek egy sorának közepe, a padlótól. */
export const signalRow = (i: number): number => M.signals.y + M.signals.h - M.signals.top - i * M.signals.row;
export function spotBoxes(): { spot: MineSpot; box: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number } }[] {
  const { keys: Q, books } = M, B = TAG_BOARD, x = P.lampRoom - P.partition / 2, w = books.page, d = w / PAGE_ASPECT / 2, U = P.upper, { map: A, tapes: V, recorder: E, power: F, pumps: H, office: J } = M, lying = (spot: 'floodPlan' | 'defector', { x, y, z, w: wide }: { x: number; y: number; z: number; w: number }) => { const deep = wide / LEDGER[spot].aspect; return { spot, box: { x0: x - wide / 2, x1: x + wide / 2, y0: y - 0.01, y1: y + 0.03, z0: z - deep / 2, z1: z + deep / 2 } }; };
  const chest = { x0: J.cassette.x - J.cassette.w / 2, x1: J.cassette.x + J.cassette.w / 2, y0: J.cassette.y, y1: J.cassette.y + J.cassette.h, z0: J.cassette.z - J.cassette.d, z1: J.cassette.z + 0.02 };
  const book = (id: 'lampBook' | 'guardBook' | 'eventLog') => { const b = books[id], [hx, hz] = id === 'eventLog' ? [d, w] : [w, d]; return { spot: id, box: { x0: b.x - hx, x1: b.x + hx, y0: b.y, y1: b.y + 0.03, z0: b.z - hz, z1: b.z + hz } }; };
  return [
    { spot: 'keyHook', box: { x0: x - Q.depth, x1: x, y0: Q.y, y1: Q.y + Q.h, z0: Q.z - Q.w / 2, z1: Q.z + Q.w / 2 } }, book('lampBook'), book('guardBook'),
    { spot: 'board', box: { x0: B.x - B.w / 2, x1: B.x + B.w / 2, y0: B.y, y1: B.y + B.h, z0: B.z, z1: B.z + 0.05 } }, book('eventLog'),
    { spot: 'mineMap', box: { x0: A.x - 0.03, x1: A.x + 0.02, y0: A.y - A.h / 2, y1: A.y + A.h / 2, z0: A.z - A.w / 2, z1: A.z + A.w / 2 } },
    { spot: 'shelf', box: { x0: V.x - 0.8, x1: V.x + 0.8, y0: U + 1.17, y1: U + 1.5, z0: P.stairs + 0.06, z1: P.stairs + 0.4 } },
    { spot: 'recorder', box: { x0: E.x - 0.18, x1: E.x + 0.17, y0: E.y, y1: E.y + 0.5, z0: E.z - 0.28, z1: E.z + 0.28 } },
    { spot: 'pumps', box: { x0: H.x0 - 0.12, x1: H.x0, y0: L, y1: 1.9, z0: H.door - 0.6, z1: H.door + 0.6 } },
    { spot: 'gateKey', box: { x0: J.gateKey.x - 0.07, x1: J.gateKey.x + 0.07, y0: J.gateKey.y - 0.2, y1: J.gateKey.y + 0.05, z0: J.gateKey.z - 0.09, z1: J.gateKey.z } },
    lying('floodPlan', J.plan), lying('defector', J.defector), { spot: 'cassette', box: chest }, { spot: 'ottoNote', box: chest },
    ...SIGNAL_IDS.map((id, i) => { const { signals: Z } = M, z = K.z0 + K.wall, y = signalRow(i); return { spot: `signal:${id}` as const, box: { x0: Z.x - Z.w / 2, x1: Z.x + Z.w / 2, y0: y - Z.row / 2, y1: y + Z.row / 2, z0: z - 0.02, z1: z + 0.02 } }; }),
    ...SWITCH_IDS.map((id, i) => { const [cx, cy] = switchAt(i); return { spot: `switch:${id}` as const, box: { x0: F.x - F.depth - 0.07, x1: F.x, y0: F.y + cy - F.dy / 2 - 0.03, y1: F.y + cy + F.dy / 2 - 0.05, z0: F.z + cx - F.dx / 2, z1: F.z + cx + F.dx / 2 } }; }),
  ];
}
/** Melyik szám kampójára néz a megadott pontból; `undefined`, ha a tábla mellé. */
export function aimedTag(from: { x: number; y: number; z: number }, yaw: number, pitch: number): number | undefined {
  const B = TAG_BOARD, dz = -Math.cos(yaw) * Math.cos(pitch), t = (B.z + 0.04 - from.z) / dz;
  if (dz >= 0 || t <= 0) return undefined;
  const x = from.x - Math.sin(yaw) * Math.cos(pitch) * t - B.x, y = from.y + Math.sin(pitch) * t - B.y;
  // Egy kampóhoz a fölötte lévő kis rés, a biléta és a névtábla tartozik.
  const column = Math.floor(x / B.dx + B.columns / 2), row = Math.floor((B.h - B.first + (B.dy - B.plate.drop - B.plate.h) / 2 - y) / B.dy);
  return column < 0 || column >= B.columns || row < 0 || row >= B.rows ? undefined : B.from + row * B.columns + column;
}

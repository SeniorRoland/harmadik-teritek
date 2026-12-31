import { GUARD_BOOK_DATE, GUARD_ROUNDS } from '../../story/chapter4/puzzles/guardBook';
import { LAMP_BOOK_DATE, LAMP_ROWS } from '../../story/chapter4/puzzles/lampBook';
import { CHAMBERS } from '../../story/chapter4/puzzles/mineMap';
import { LOG_ROWS } from '../../story/chapter4/puzzles/tape';
import { MINE as M } from '../../config';
import { TEXTS4 } from '../../story/chapter4/texts.hu';
import { seeded } from '../random';

type G = CanvasRenderingContext2D;
type Stroke = readonly (readonly [number, number])[];
export type LedgerId = 'lampBook' | 'guardBook' | 'eventLog' | 'mineMap' | 'floodPlan' | 'defector' | 'ottoNote';
/** A lap szélességének és magasságának aránya. */
export const PAGE_ASPECT = 1.28;

const HAND = "'Segoe Script', 'Bradley Hand', cursive", ring = (cx: number, cy: number, rx: number, ry: number, from = 0, turn = 1): Stroke => Array.from({ length: 13 }, (_, i) => { const a = from + (i / 12) * Math.PI * 2 * turn; return [cx + Math.sin(a) * rx, cy - Math.cos(a) * ry] as const; });
/** A raktáros számjegyei: 0,6 széles, 1 magas dobozban, felülről lefelé. */
const DIGITS: Readonly<Record<string, readonly Stroke[]>> = {
  0: [ring(0.3, 0.5, 0.26, 0.49, 0.2)],
  1: [[[0.08, 0.3], [0.33, 0], [0.33, 0.5], [0.33, 1]], [[0.12, 1], [0.33, 0.99], [0.55, 1]]],
  2: [[[0.06, 0.26], [0.14, 0.05], [0.34, 0], [0.52, 0.14], [0.5, 0.36], [0.28, 0.68], [0.04, 0.98], [0.3, 0.95], [0.58, 0.98]]],
  3: [[[0.08, 0.1], [0.3, 0], [0.5, 0.14], [0.44, 0.36], [0.24, 0.46], [0.48, 0.54], [0.56, 0.76], [0.36, 0.98], [0.06, 0.9]]],
  4: [[[0.4, 0], [0.2, 0.36], [0.02, 0.68], [0.3, 0.67], [0.6, 0.65]], [[0.42, 0.4], [0.41, 0.7], [0.39, 1.02]]],
  5: [[[0.14, 0.03], [0.11, 0.22], [0.09, 0.42], [0.32, 0.37], [0.54, 0.54], [0.5, 0.86], [0.28, 1], [0.04, 0.9]], [[0.14, 0.03], [0.34, 0.03], [0.55, 0]]],
  6: [[[0.46, 0], [0.2, 0.28], [0.06, 0.66], [0.18, 0.97], [0.42, 0.95], [0.54, 0.72], [0.38, 0.52], [0.12, 0.64]]],
  7: [[[0.04, 0.08], [0.06, 0.02], [0.32, 0.03], [0.57, 0.01]], [[0.57, 0.01], [0.38, 0.42], [0.22, 1]], [[0.16, 0.5], [0.35, 0.47], [0.54, 0.49]]],
  8: [[[0.48, 0.14], [0.28, 0], [0.1, 0.18], [0.28, 0.44], [0.52, 0.72], [0.32, 1], [0.08, 0.8], [0.24, 0.5], [0.48, 0.14]]],
  9: [[...ring(0.3, 0.27, 0.22, 0.26, 1.4)], [[0.52, 0.24], [0.5, 0.62], [0.38, 1]]],
  ':': [[[0.16, 0.36], [0.17, 0.39]], [[0.15, 0.8], [0.16, 0.83]]],
};
/** Aki a hamis sort írta: a hetesét nem húzza át, az egyesének nincs talpa. */
const OTHER: Readonly<Record<string, readonly Stroke[]>> = { 1: [DIGITS['1']![0]!], 7: [[[0.02, 0.05], [0.3, 0.02], [0.58, 0.03], [0.42, 0.4], [0.3, 1]]] };
const INK = '#262b3c', BLUER = '#26376a';

function numerals(g: G, text: string, x: number, y: number, size: number, forged: boolean, rnd: () => number): void {
  g.save();
  g.lineWidth = size * (forged ? 0.075 : 0.085); g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = forged ? BLUER : INK;
  let at = x;
  for (const ch of text) {
    const strokes = (forged && OTHER[ch]) || DIGITS[ch]!, tall = size * (0.94 + rnd() * 0.12), lean = (forged ? 0.05 : 0.14) + (rnd() - 0.5) * 0.05, drop = (rnd() - 0.5) * size * 0.07, wob = () => (rnd() - 0.5) * 0.045;
    for (const s of strokes) {
      const p = s.map(([u, v]) => { const px = u + wob(), py = v + wob(); return [at + (px + (1 - py) * lean) * tall, y - tall + py * tall + drop] as const; });
      g.beginPath(); g.moveTo(...p[0]!);
      for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(...p[i]!, (p[i]![0] + p[i + 1]![0]) / 2, (p[i]![1] + p[i + 1]![1]) / 2);
      g.lineTo(...p.at(-1)!); g.stroke();
    }
    at += tall * (ch === ':' ? 0.36 : 0.74);
  }
  g.restore();
}

/** Megsárgult, vonalas könyvlap; balra a gerinc felé sötétedik. */
function paper(g: G, w: number, h: number, base: string, lines: number, top: number, gap: number, rnd: () => number): void {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgb(110 84 44 / ${0.015 + rnd() * 0.03})`; g.fillRect(rnd() * w, rnd() * h, w * (0.003 + rnd() * 0.02), 1 + rnd() * 2); }
  for (let i = 0; i < 9; i++) { const x = rnd() * w, y = rnd() * h, r = w * (0.03 + rnd() * 0.1), s = g.createRadialGradient(x, y, r * 0.2, x, y, r); s.addColorStop(0, 'rgb(120 82 34 / 0.09)'); s.addColorStop(0.85, 'rgb(120 82 34 / 0.05)'); s.addColorStop(1, 'rgb(120 82 34 / 0)'); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.fillStyle = 'rgb(70 95 120 / 0.42)';
  for (let i = 0; i <= lines; i++) g.fillRect(w * 0.045, top + i * gap, w * 0.92, Math.max(1, h * 0.0016));
  const spine = g.createLinearGradient(0, 0, w * 0.09, 0); spine.addColorStop(0, 'rgb(40 26 10 / 0.6)'); spine.addColorStop(0.35, 'rgb(60 42 18 / 0.2)'); spine.addColorStop(1, 'rgb(60 42 18 / 0)');
  g.fillStyle = spine; g.fillRect(0, 0, w * 0.09, h);
}
const columns = (g: G, w: number, h: number, top: number, at: readonly number[]) => { g.fillStyle = 'rgb(150 50 40 / 0.45)'; for (const u of at) g.fillRect(w * u, top, Math.max(1, w * 0.0014), h - top * 1.35); };

/** A lap beosztása: az első sor teteje és egy sor magassága, a lap magasságának arányában. */
const LINES = { lampBook: { top: 0.17, row: 0.098, rows: LAMP_ROWS.length }, guardBook: { top: 0.17, row: 0.087, rows: GUARD_ROUNDS.length }, eventLog: { top: 0.24, row: 0.13, rows: LOG_ROWS.length } } as const;
export interface Area { x: number; y: number; w: number; h: number }
const lines = ({ top, row, rows }: { top: number; row: number; rows: number }): Area[] => Array.from({ length: rows }, (_, i) => ({ x: 0.06, y: top + row * i, w: 0.91, h: row }));
/** A három kamra helye a térképen, a `CHAMBERS` sorrendjében. */
const CHAMBER_AT: readonly (readonly [number, number])[] = [[0.17, 0.27], [0.845, 0.5], [0.565, 0.655]];
/** Az ütemterv sorai a papíron: I., III., II., ahogy a víz odaér. */
const PLAN_ROW = [0, 2, 1] as const, PLAN = { top: 0.52, row: 0.135 } as const;
/** Laponként a kiválasztható részek a lap méretének arányában, és a lap szélességének és magasságának aránya. */
export const LEDGER: Readonly<Record<LedgerId, { aspect: number; areas: readonly Area[] }>> = {
  lampBook: { aspect: PAGE_ASPECT, areas: lines(LINES.lampBook) }, guardBook: { aspect: PAGE_ASPECT, areas: lines(LINES.guardBook) }, eventLog: { aspect: PAGE_ASPECT, areas: lines(LINES.eventLog) },
  mineMap: { aspect: M.map.w / M.map.h, areas: CHAMBERS.map((_, i) => { const [x, y] = CHAMBER_AT[i]!; return { x: x - 0.055, y: y - 0.075, w: 0.11, h: 0.15 }; }) },
  floodPlan: { aspect: 1.12, areas: CHAMBERS.map((_, i) => ({ x: 0.08, y: PLAN.top + PLAN.row * PLAN_ROW[i]!, w: 0.84, h: PLAN.row })) }, defector: { aspect: 0.92, areas: [] }, ottoNote: { aspect: 1.5, areas: [] },
};

/** A lámpakiadó könyv 1986. december 24-i oldala. */
function lampPage(g: G, w: number, h: number): void {
  const rnd = seeded(1986), { top, row } = LINES.lampBook, size = h * row * 0.62;
  paper(g, w, h, '#d9cba6', 8, h * top, h * row, rnd);
  columns(g, w, h, h * top, [0.075, 0.27, 0.485]);
  g.fillStyle = INK; g.textBaseline = 'alphabetic'; g.font = `${h * 0.062}px ${HAND}`; g.fillText(LAMP_BOOK_DATE, w * 0.31, h * 0.115);
  LAMP_ROWS.forEach(({ lamp, out, back, forged = false }, i) => {
    const y = h * (top + row * (i + 0.84));
    numerals(g, String(lamp), w * (0.1 + (rnd() - 0.5) * 0.008), y, size, forged, rnd);
    numerals(g, out, w * (0.295 + (rnd() - 0.5) * 0.008), y, size, forged, rnd);
    g.save();
    g.translate(w * (0.51 + rnd() * 0.008), y); g.transform(1, 0, forged ? 0.1 : -0.03, 1, 0, 0); g.rotate((rnd() - 0.5) * 0.012);
    g.fillStyle = forged ? BLUER : INK; g.font = `${size * (forged ? 0.68 : 0.72)}px ${HAND}`; g.fillText(TEXTS4['lampBook.back']!, 0, 0, w * 0.235);
    g.restore();
    numerals(g, back, w * (0.77 + (rnd() - 0.5) * 0.008), y, size, forged, rnd);
  });
}

/** Marci bácsi őrkönyve ma estéről: óránként pipa és kézjegy. */
function guardPage(g: G, w: number, h: number): void {
  const rnd = seeded(62), { top, row } = LINES.guardBook, size = h * row * 0.6;
  paper(g, w, h, '#e2dcc8', GUARD_ROUNDS.length, h * top, h * row, rnd);
  columns(g, w, h, h * top, [0.075, 0.33, 0.52]);
  g.fillStyle = '#2b3350'; g.textBaseline = 'alphabetic'; g.font = `${h * 0.07}px ${HAND}`; g.fillText(GUARD_BOOK_DATE, w * 0.28, h * 0.118);
  g.strokeStyle = '#2b3350'; g.lineCap = g.lineJoin = 'round';
  GUARD_ROUNDS.forEach(({ hour, done }, i) => {
    const y = h * (top + row * (i + 0.8)), j = () => (rnd() - 0.5) * size * 0.12;
    g.font = `${size * 0.95}px ${HAND}`; g.fillText(hour, w * 0.115 + j(), y);
    if (!done) return;
    g.lineWidth = size * 0.085;
    g.beginPath(); g.moveTo(w * 0.395 + j(), y - size * 0.4); g.lineTo(w * 0.41 + j(), y - size * 0.05); g.lineTo(w * 0.45 + j(), y - size * 0.9 + j()); g.stroke();
    // Kézjegy: mindig ugyanaz az egy vonással írt hurok.
    g.lineWidth = size * 0.06;
    const x = w * 0.6 + j() * 2;
    g.beginPath(); g.moveTo(x, y + j());
    for (const [a, b, c, d] of [[0.1, -1, 0.42, -0.55], [0.1, 0.1, 0.62, -0.1], [0.8, -0.75, 0.95, -0.1], [1.15, -0.5, 1.3, -0.08], [1.7, -0.4, 2.7, -0.25]] as const) g.quadraticCurveTo(x + a * size, y + b * size, x + c * size + j(), y + d * size + j());
    g.stroke();
  });
}

/** A diszpécser eseménynaplója 1986. december 24-ről. A számlálót csak két sorba írták be, a harmadiknál kávéfolt takarja. */
function logPage(g: G, w: number, h: number): void {
  const rnd = seeded(2412), { top, row } = LINES.eventLog, size = h * row * 0.4, ink = '#24303f';
  paper(g, w, h, '#d6cfb2', LOG_ROWS.length, h * top, h * row, rnd);
  columns(g, w, h, h * top, [0.075, 0.235, 0.83]);
  g.fillStyle = ink; g.textBaseline = 'alphabetic';
  const [head, ...rest] = TEXTS4['dispatch.log']!.split('\n')[0]!.replace(/[„”]/g, '').split(/(?<=\.) (?=A)/);
  g.font = `${h * 0.058}px ${HAND}`; g.fillText(head!, w * 0.1, h * 0.105);
  g.font = `${h * 0.044}px ${HAND}`; g.fillText(rest.join(' '), w * 0.1, h * 0.185, w * 0.86);
  LOG_ROWS.forEach(({ time, text, counter, stain }, i) => {
    const y = h * (top + row * (i + 0.7));
    numerals(g, time, w * 0.092, y, size * 0.92, false, rnd);
    g.fillStyle = ink; g.font = `${size}px ${HAND}`; g.fillText(text, w * 0.25, y + (rnd() - 0.5) * size * 0.1, w * 0.565);
    if (counter || stain) numerals(g, String(counter ?? 888), w * 0.86, y, size * 0.92, false, rnd);
    if (!stain) return;
    // Rászáradt kávé: a közepe is sötét, a szegélye a legsötétebb.
    const cx = w * 0.897, cy = y - size * 0.42, r = size * 1.5;
    for (let n = 0; n < 5; n++) { g.fillStyle = `rgb(${72 - n * 5} ${44 - n * 3} 20 / 0.62)`; g.beginPath(); for (let a = 0; a <= 36; a++) { const t = (a / 36) * Math.PI * 2, d = r * (0.86 + 0.07 * Math.sin(t * 3 + n) + 0.05 * Math.sin(t * 5 + n * 2)); g.lineTo(cx + Math.cos(t) * d, cy + Math.sin(t) * d * 0.8); } g.fill(); }
    g.strokeStyle = 'rgb(44 24 8 / 0.75)'; g.lineWidth = size * 0.09; g.beginPath(); g.ellipse(cx, cy, r * 0.93, r * 0.76, 0.1, 0, 6.3); g.stroke();
  });
}

/** Falitérkép: az akna és a két mező, a kutatótáró a ház alól, a cső és az utólag berajzolt gát. */
function mapSheet(g: G, w: number, h: number): void {
  const rnd = seeded(1951), at = (x: number, y: number) => [x * w, y * h] as const, u = h / 100, SIGN = "'Arial Narrow', Arial, sans-serif";
  g.fillStyle = '#d3c8a6'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgb(105 82 46 / ${0.02 + rnd() * 0.035})`; g.fillRect(rnd() * w, rnd() * h, w * (0.002 + rnd() * 0.015), 1 + rnd() * 2); }
  // Rétegvonalak halványan.
  g.lineWidth = u * 0.16; g.strokeStyle = 'rgb(130 100 58 / 0.4)';
  for (let n = 0; n < 9; n++) { g.beginPath(); for (let i = 0; i <= 60; i++) { const x = i / 60; g.lineTo(x * w, h * (0.1 + n * 0.1 + 0.05 * Math.sin(x * 5 + n * 0.7) + 0.02 * Math.sin(x * 13 + n * 1.9))); } g.stroke(); }
  g.fillStyle = 'rgb(150 120 72 / 0.18)'; for (const x of [1 / 3, 2 / 3]) g.fillRect(x * w - u * 0.3, 0, u * 0.6, h); g.fillRect(0, h * 0.5 - u * 0.3, w, u * 0.6);
  g.lineCap = g.lineJoin = 'round';
  const gallery = (...p: (readonly [number, number])[]) => { for (const [width, color] of [[2.7, '#4c4334'], [1.9, '#efe7cb']] as const) { g.strokeStyle = color; g.lineWidth = u * width; g.beginPath(); p.forEach(([x, y]) => g.lineTo(x * w, y * h)); g.stroke(); } };
  const pipe = (...p: (readonly [number, number])[]) => { g.strokeStyle = '#2b5a86'; g.lineWidth = u * 0.62; g.beginPath(); p.forEach(([x, y]) => g.lineTo(x * w, y * h - u * 0.02)); g.stroke(); g.fillStyle = '#2b5a86'; p.forEach(([x, y], i) => { if (i) { const [a, b] = p[i - 1]!, n = Math.floor(Math.hypot((x - a) * w, (y - b) * h) / (u * 5)); for (let k = 1; k <= n; k++) { const t = k / (n + 1); g.beginPath(); g.arc((a + (x - a) * t) * w, (b + (y - b) * t) * h, u * 0.62, 0, 7); g.fill(); } } }); };
  const word = (text: string, x: number, y: number, size: number, color = '#2c261c', font = SIGN, align: CanvasTextAlign = 'center') => { g.fillStyle = color; g.font = `700 ${u * size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(text, x * w, y * h); };
  const SHAFT = [0.5, 0.27] as const, HOUSE = [0.085, 0.79] as const, DAM = [0.655, 0.6] as const;
  const west = [SHAFT, [0.36, 0.25], [0.17, 0.27], [0.09, 0.36]] as const, east = [SHAFT, [0.66, 0.24], [0.79, 0.33], [0.845, 0.5], [0.9, 0.62]] as const, ours = [HOUSE, [0.25, 0.75], [0.42, 0.69], [0.565, 0.655], DAM, [0.75, 0.55], [0.845, 0.5]] as const;
  gallery([0.27, 0.262], [0.24, 0.4]); gallery([0.17, 0.27], [0.14, 0.13]); gallery([0.72, 0.28], [0.78, 0.14]); gallery([0.845, 0.5], [0.94, 0.42]);
  gallery(...west); gallery(...east); gallery(...ours);
  pipe([0.17, 0.27], [0.36, 0.25], [0.47, 0.268]); pipe(...ours);
  // A nyugati csövet kihúzták a térképről.
  g.strokeStyle = '#a32a1c'; g.lineWidth = u * 0.7;
  for (let i = 0; i < 6; i++) { const x = 0.215 + i * 0.043, y = 0.262 - i * 0.002; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(...at(x - 0.011, y - s * 0.017)); g.lineTo(...at(x + 0.011, y + s * 0.017)); g.stroke(); } }
  g.save(); g.translate(...at(0.32, 0.182)); g.rotate(-0.03); word('Leszerelve, 1984', 0, 0, 3.6, '#a32a1c', HAND); g.restore();
  // A gát utólag, piros ceruzával került rá.
  const dam = (x: number, y: number, turn: number) => { g.save(); g.translate(x * w, y * h); g.rotate(turn); g.fillStyle = '#a32a1c'; g.fillRect(-u * 0.95, -u * 3.6, u * 1.9, u * 7.2); g.strokeStyle = '#f0e2c4'; g.lineWidth = u * 0.28; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(-u * 0.95, i * u * 1.4); g.lineTo(u * 0.95, i * u * 1.4 - u * 0.7); g.stroke(); } g.restore(); };
  dam(DAM[0], DAM[1], -0.42);
  // Az akna és a ház.
  const [sx, sy] = at(...SHAFT); g.fillStyle = '#efe7cb'; g.strokeStyle = '#2c261c'; g.lineWidth = u * 0.6; g.beginPath(); g.rect(sx - u * 2.6, sy - u * 2.6, u * 5.2, u * 5.2); g.fill(); g.stroke(); g.beginPath(); g.moveTo(sx - u * 2.6, sy - u * 2.6); g.lineTo(sx + u * 2.6, sy + u * 2.6); g.moveTo(sx + u * 2.6, sy - u * 2.6); g.lineTo(sx - u * 2.6, sy + u * 2.6); g.stroke();
  const [ax, ay] = at(...HOUSE); g.fillStyle = '#4c4334'; g.beginPath(); g.moveTo(ax - u * 3, ay - u * 0.5); g.lineTo(ax, ay - u * 4.2); g.lineTo(ax + u * 3, ay - u * 0.5); g.lineTo(ax + u * 2.3, ay - u * 0.5); g.lineTo(ax + u * 2.3, ay + u * 2.6); g.lineTo(ax - u * 2.3, ay + u * 2.6); g.lineTo(ax - u * 2.3, ay - u * 0.5); g.fill();
  word('Borbála-akna', 0.505, 0.365, 4); word('Nyugati mező', 0.17, 0.485, 4.6, 'rgb(44 38 28 / 0.75)'); word('Keleti mező', 0.86, 0.76, 4.6, 'rgb(44 38 28 / 0.75)');
  g.save(); g.translate(...at(0.31, 0.79)); g.rotate(-0.14); word(TEXTS4['key.label']!, 0, 0, 4); g.restore();
  CHAMBER_AT.forEach(([x, y], i) => { const [cx, cy] = at(x, y); g.fillStyle = '#f4edd6'; g.strokeStyle = '#1f5a3c'; g.lineWidth = u * 0.75; g.beginPath(); g.arc(cx, cy, u * 4.1, 0, 7); g.fill(); g.stroke(); word(['I.', 'II.', 'III.'][i]!, x, y + 0.004, 4.6, '#1f5a3c'); });
  // Jelmagyarázat.
  const lx = 0.56, ly = 0.86; g.fillStyle = 'rgb(239 231 203 / 0.75)'; g.strokeStyle = '#4c4334'; g.lineWidth = u * 0.35; g.beginPath(); g.rect(lx * w, ly * h, 0.41 * w, 0.105 * h); g.fill(); g.stroke();
  pipe([lx + 0.018, ly + 0.052], [lx + 0.062, ly + 0.052]); word('Cső', lx + 0.074, ly + 0.055, 3.6, '#2c261c', SIGN, 'left');
  g.save(); g.translate((lx + 0.155) * w, (ly + 0.052) * h); g.scale(0.62, 0.62); dam(0, 0, 0); g.restore(); word('Gát', lx + 0.172, ly + 0.055, 3.6, '#2c261c', SIGN, 'left');
  g.fillStyle = '#f4edd6'; g.strokeStyle = '#1f5a3c'; g.lineWidth = u * 0.6; g.beginPath(); g.arc((lx + 0.25) * w, (ly + 0.052) * h, u * 2.1, 0, 7); g.fill(); g.stroke(); word('Mentőkamra', lx + 0.272, ly + 0.055, 3.6, '#2c261c', SIGN, 'left');
  g.strokeStyle = '#4c4334'; g.lineWidth = u * 0.5; g.strokeRect(u * 2.2, u * 2.2, w - u * 4.4, h - u * 4.4);
}

const TYPED = "'Courier New', Courier, monospace";
/** Írólap foltokkal és a hajtás nyomával. */
function leaf(g: G, w: number, h: number, base: string, folds: readonly number[], rnd: () => number): void {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgb(110 84 44 / ${0.015 + rnd() * 0.03})`; g.fillRect(rnd() * w, rnd() * h, w * (0.003 + rnd() * 0.02), 1 + rnd() * 2); }
  for (const y of folds) { const s = g.createLinearGradient(0, h * (y - 0.02), 0, h * (y + 0.02)); s.addColorStop(0, 'rgb(70 50 20 / 0)'); s.addColorStop(0.48, 'rgb(70 50 20 / 0.22)'); s.addColorStop(0.52, 'rgb(255 250 230 / 0.3)'); s.addColorStop(1, 'rgb(255 250 230 / 0)'); g.fillStyle = s; g.fillRect(0, h * (y - 0.02), w, h * 0.04); }
}
/** Sortörés szélesség szerint. */
function wrapped(g: G, text: string, width: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) { const next = line ? `${line} ${word}` : word; if (line && g.measureText(next).width > width) { out.push(line); line = word; } else line = next; }
  return [...out, line];
}

/** Gábor ütemterve: friss nyomtatvány, három kamra, három időtartam. */
function planPage(g: G, w: number, h: number): void {
  const [title, start, reach, ...rows] = TEXTS4['floodPlan.text']!.split('\n'), SIGN = 'Arial, sans-serif', head = title!.split(' · ');
  g.fillStyle = '#d9d8cf'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2f4b3c'; g.fillRect(w * 0.08, h * 0.1, w * 0.84, h * 0.008);
  g.fillStyle = '#1c1f1d'; g.textBaseline = 'middle'; g.font = `700 ${h * 0.068}px ${SIGN}`; g.fillText(head[0]!, w * 0.08, h * 0.175, w * 0.84);
  g.font = `${h * 0.046}px ${SIGN}`; g.fillText(head[1]!, w * 0.08, h * 0.25);
  g.font = `700 ${h * 0.048}px ${SIGN}`; g.fillText(start!, w * 0.08, h * 0.35, w * 0.84);
  g.font = `${h * 0.044}px ${SIGN}`; g.fillText(reach!, w * 0.08, h * 0.455);
  rows.forEach((row, i) => {
    const y = h * (PLAN.top + PLAN.row * i), [name, time] = row.split(': ');
    g.fillStyle = i % 2 ? '#d0cfc5' : '#c4c6bb'; g.fillRect(w * 0.08, y, w * 0.84, h * PLAN.row);
    g.strokeStyle = '#7c8279'; g.lineWidth = h * 0.0025; g.strokeRect(w * 0.08, y, w * 0.84, h * PLAN.row);
    g.fillStyle = '#1c1f1d'; g.font = `700 ${h * 0.052}px ${SIGN}`; g.fillText(name!, w * 0.11, y + h * PLAN.row * 0.53); g.textAlign = 'right'; g.fillText(time!, w * 0.89, y + h * PLAN.row * 0.53); g.textAlign = 'left';
  });
}

/** Géppel írt határozat 1987-ből. */
function defectorPage(g: G, w: number, h: number): void {
  const rnd = seeded(1987), [date, text] = TEXTS4['defector.text']!.split('\n'), size = h * 0.052;
  leaf(g, w, h, '#cbbd98', [0.36, 0.69], rnd);
  g.fillStyle = '#2a2620'; g.textBaseline = 'alphabetic'; g.font = `${size}px ${TYPED}`;
  g.textAlign = 'right'; g.fillText(date!, w * 0.9, h * 0.13); g.textAlign = 'left';
  let y = h * 0.29;
  for (const sentence of text!.split(/(?<=\.) /)) { for (const line of wrapped(g, sentence, w * 0.8)) { g.fillText(line, w * 0.1, y + (rnd() - 0.5) * size * 0.06); y += size * 1.5; } y += size * 0.45; }
  // Elmosódott körbélyegző, olvashatatlanul.
  g.save(); g.translate(w * 0.72, h * 0.86); g.rotate(-0.25); g.strokeStyle = 'rgb(70 60 130 / 0.5)'; g.lineWidth = w * 0.007;
  for (const r of [0.095, 0.06]) { g.beginPath(); g.arc(0, 0, w * r, 0.2, 6.1); g.stroke(); }
  for (let i = 0; i < 20; i++) { g.rotate(Math.PI / 10); g.strokeRect(-w * 0.004, -w * 0.086, w * 0.007, w * 0.014); }
  g.restore();
}

/** Ottó három sora egy naptárlap hátán. */
function notePage(g: G, w: number, h: number): void {
  const rnd = seeded(27);
  leaf(g, w, h, '#cfc19c', [0.5], rnd);
  g.fillStyle = '#23304f'; g.textBaseline = 'alphabetic';
  TEXTS4['ottoNote.text']!.split('\n').forEach((line, i) => { g.save(); g.translate(w * (0.1 + 0.015 * i), h * (0.29 + i * 0.235)); g.rotate(-0.025 + rnd() * 0.012); g.font = `${h * (i ? 0.125 : 0.1)}px ${HAND}`; g.fillText(line, 0, 0, w * 0.82); g.restore(); });
}

const PAGES: Readonly<Record<LedgerId, (g: G, w: number, h: number) => void>> = { lampBook: lampPage, guardBook: guardPage, eventLog: logPage, mineMap: mapSheet, floodPlan: planPage, defector: defectorPage, ottoNote: notePage };
/** Ceruzakarika a helyes kamra körül. */
export function markChamber(canvas: HTMLCanvasElement): void {
  const g = canvas.getContext('2d')!, { width: w, height: h } = canvas, [x, y] = CHAMBER_AT[2]!;
  g.strokeStyle = 'rgb(38 38 42 / 0.85)'; g.lineWidth = h * 0.008; g.lineCap = 'round'; g.beginPath();
  for (let i = 0; i <= 50; i++) { const a = (i / 50) * 7.2 - 1; g.lineTo(x * w + Math.cos(a) * h * (0.076 + i * 0.0002), y * h + Math.sin(a) * h * (0.066 - i * 0.0001)); }
  g.stroke();
}
/** Egy könyvlap képe; ugyanez fekszik az asztalon és nyílik meg közelről. */
export function ledgerCanvas(id: LedgerId, width: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!;
  canvas.width = width; canvas.height = Math.round(width / LEDGER[id].aspect);
  PAGES[id](g, canvas.width, canvas.height);
  return canvas;
}

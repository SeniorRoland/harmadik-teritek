import { GUARD_BOOK_DATE, GUARD_ROUNDS } from '../../story/chapter4/puzzles/guardBook';
import { LAMP_BOOK_DATE, LAMP_ROWS } from '../../story/chapter4/puzzles/lampBook';
import { TEXTS4 } from '../../story/chapter4/texts.hu';
import { seeded } from '../random';

type G = CanvasRenderingContext2D;
type Stroke = readonly (readonly [number, number])[];
export type LedgerId = 'lampBook' | 'guardBook';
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
export const LEDGER = { lampBook: { top: 0.17, row: 0.098, rows: LAMP_ROWS.length }, guardBook: { top: 0.17, row: 0.087, rows: GUARD_ROUNDS.length } } as const;

/** A lámpakiadó könyv 1986. december 24-i oldala. */
function lampPage(g: G, w: number, h: number): void {
  const rnd = seeded(1986), { top, row } = LEDGER.lampBook, size = h * row * 0.62;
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
  const rnd = seeded(62), { top, row } = LEDGER.guardBook, size = h * row * 0.6;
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

/** Egy könyvlap képe; ugyanez fekszik az asztalon és nyílik meg közelről. */
export function ledgerCanvas(id: LedgerId, width: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!;
  canvas.width = width; canvas.height = Math.round(width / PAGE_ASPECT);
  (id === 'lampBook' ? lampPage : guardPage)(g, canvas.width, canvas.height);
  return canvas;
}

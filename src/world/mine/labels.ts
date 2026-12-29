import { CanvasTexture, SRGBColorSpace } from 'three';
import { MINE as M } from '../../config';
import { TAG_NAMES } from '../../story/chapter4/puzzles/tagBoard';
import { TEXTS4 } from '../../story/chapter4/texts.hu';
import { seeded } from '../random';
import { hookAt, keyHookAt, rackAt, TAG_BOARD as B } from './pieces';

const { corridor: O } = M;
const finish = (canvas: HTMLCanvasElement): CanvasTexture => { const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 8; return map; };

/** A kapu rozsdás táblája: az első sora nagyobb. */
export function gateSignTexture(): CanvasTexture {
  const { size: [w, h] } = M.gate.sign, canvas = document.createElement('canvas'), g = canvas.getContext('2d')!, k = 640, W = canvas.width = Math.round(w * k), H = canvas.height = Math.round(h * k), rnd = seeded(1951);
  g.fillStyle = '#c3bda6'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#2b2a26'; g.lineWidth = 9; g.strokeRect(20, 20, W - 40, H - 40);
  g.fillStyle = '#23211d'; g.textAlign = 'center'; g.textBaseline = 'middle';
  TEXTS4['gate.sign']!.split('\n').forEach((line, i) => { g.font = `700 ${i ? 62 : 128}px 'Arial Narrow', Arial, sans-serif`; g.fillText(line, W / 2, H * (i ? 0.72 : 0.37), W - 100); });
  for (let i = 0; i < 1300; i++) {
    // A rozsda a szélekről terjed befelé.
    const x = rnd() < 0.6 ? (rnd() < 0.5 ? rnd() ** 2.6 * 0.5 : 1 - rnd() ** 2.6 * 0.5) : rnd(), y = rnd() < 0.7 ? (rnd() < 0.4 ? rnd() ** 2.6 * 0.4 : 1 - rnd() ** 2.2 * 0.4) : rnd(), r = 1.5 + rnd() ** 3 * 17;
    g.fillStyle = `rgb(${85 + rnd() * 50} ${40 + rnd() * 26} ${20 + rnd() * 16} / ${0.15 + rnd() * 0.45})`;
    g.beginPath(); g.ellipse(x * W, y * H, r, r * (0.6 + rnd()), rnd() * 3, 0, 7); g.fill();
  }
  return finish(canvas);
}

/** Elkopott, olvashatatlan kézírás. */
function worn(g: CanvasRenderingContext2D, x: number, y: number, w: number, size: number, rnd: () => number, color: string): void {
  g.strokeStyle = color; g.lineWidth = size * 0.13; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x, y);
  const gap = 0.35 + rnd() * 0.25;
  for (let u = 0; u < w; u += size * 0.3) {
    // Két szó: köztük kis hely marad.
    if (Math.abs(u / w - gap) < 0.035) { g.stroke(); g.beginPath(); g.moveTo(x + u + size * 0.3, y); continue; }
    g.quadraticCurveTo(x + u + size * 0.1, y - size * (0.25 + rnd() * (rnd() < 0.25 ? 0.8 : 0.35)), x + u + size * 0.3, y - rnd() * size * 0.12);
  }
  g.stroke();
}

/** A bilétatábla névtáblái: szám és név. Csak a három fontos név olvasható, a többit elkoptatta az idő. A 317-esét ma festék takarja, a múltban ép. */
export function tagTexture(past: boolean): CanvasTexture {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!, k = 2000, rnd = seeded(301), { plate: Q } = B, W = canvas.width = Math.round(B.w * k);
  canvas.height = Math.round(B.h * k);
  g.textBaseline = 'middle';
  for (let i = 0; i < B.columns * B.rows; i++) {
    const [hx, hy] = hookAt(i), x = W / 2 + (hx - Q.w / 2) * k, y = (B.h - hy + Q.drop) * k, w = Q.w * k, h = Q.h * k, name = TAG_NAMES[B.from + i], ink = `rgb(28 25 22 / ${past ? 0.92 : 0.7 + rnd() * 0.2})`;
    if (i === B.painted && !past) {
      g.fillStyle = '#35463b';
      for (let n = 0; n < 7; n++) g.fillRect(x - 4 + rnd() * 14, y - 3 + (n * h) / 7, w - 6 - rnd() * 16, h / 6);
      continue;
    }
    g.fillStyle = past ? '#e2dac2' : `rgb(200 188 158 / ${0.55 + rnd() * 0.3})`; g.fillRect(x + 3, y + 3, w - 6, h - 6);
    g.strokeStyle = 'rgb(60 48 34 / 0.6)'; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, w - 10, h - 10);
    g.fillStyle = ink; g.textAlign = 'left'; g.font = "700 46px 'Arial Narrow', Arial, sans-serif"; g.fillText(String(B.from + i), x + 14, y + h * 0.54);
    if (name) { g.font = "600 37px 'Arial Narrow', Arial, sans-serif"; g.fillText(name, x + 96, y + h * 0.54, w - 110); } else worn(g, x + 100, y + h * 0.66, w - 124, 34, rnd, ink.replace(/[\d.]+\)$/, '0.6)'));
  }
  return finish(canvas);
}

/** A lámpaszekrény rekeszeinek számai a polcok élén. */
export function rackTexture(): CanvasTexture {
  const { w, h } = O.rack, canvas = document.createElement('canvas'), g = canvas.getContext('2d')!, k = 900;
  canvas.width = Math.round(w * k); canvas.height = Math.round((h + 0.022) * k);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "700 17px 'Arial Narrow', Arial, sans-serif";
  for (let i = 0; i < B.columns * B.rows; i++) { const [x, y] = rackAt(i), px = (x + w / 2) * k, py = (h - y + 0.011) * k; g.fillStyle = '#c9c1a8'; g.fillRect(px - 20, py - 8.5, 40, 17); g.fillStyle = '#211e1a'; g.fillText(String(B.from + i), px, py + 1); }
  return finish(canvas);
}

/** A kulcsszekrény címkéi, és a „Kutatótáró” kampóján Gábor cédulája. */
export function keyTexture(): CanvasTexture {
  const { w, h, columns, rows, research: [column, row] } = M.keys, canvas = document.createElement('canvas'), g = canvas.getContext('2d')!, k = 1600, rnd = seeded(88), W = canvas.width = Math.round(w * k), at = row * columns + column;
  canvas.height = Math.round(h * k);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < columns * rows; i++) {
    const [hx, hy] = keyHookAt(i), x = W / 2 + hx * k, y = (h - hy) * k - 62;
    g.fillStyle = `rgb(214 204 176 / ${0.75 + rnd() * 0.2})`; g.fillRect(x - 82, y - 19, 164, 38);
    // Árnyék a kampók alatt: itt lógtak évtizedekig a kulcsok.
    g.fillStyle = 'rgb(30 34 28 / 0.3)'; g.fillRect(x - 6, y + 70, 12, 92); g.beginPath(); g.ellipse(x, y + 80, 15, 19, 0, 0, 7); g.fill();
    if (i === at) { g.fillStyle = '#25231f'; g.font = "700 31px 'Arial Narrow', Arial, sans-serif"; g.fillText(TEXTS4['key.label']!, x, y + 2, 150); } else worn(g, x - 66, y + 9, 128, 27, rnd, 'rgb(40 36 30 / 0.6)');
  }
  const [hx, hy] = keyHookAt(at), [first, ...rest] = TEXTS4['key.note']!.split(/(?<=\.) (?=R\. G\.)/), words = first!.split(' ');
  g.save(); g.translate(W / 2 + hx * k, (h - hy) * k + 86); g.rotate(-0.05);
  g.shadowColor = 'rgb(0 0 0 / 0.5)'; g.shadowBlur = 14; g.shadowOffsetY = 6; g.fillStyle = '#eee9da'; g.fillRect(-118, -82, 236, 164); g.shadowColor = 'transparent';
  g.fillStyle = '#5a5348'; g.beginPath(); g.arc(0, -70, 6, 0, 7); g.fill();
  g.fillStyle = '#1b2f6b'; g.font = "italic 34px 'Segoe Print', 'Bradley Hand', cursive";
  [words.slice(0, 2).join(' '), words.slice(2).join(' '), rest.join(' ')].forEach((line, i) => g.fillText(line, i === 2 ? 56 : 0, -34 + i * 46, 214));
  g.restore();
  return finish(canvas);
}

/** Hó a konténer ablakán: a párkányon felgyűlt, a sarkokban megült, az üveg közepe tiszta, hogy be lehessen látni. */
export function windowSnowTexture(): CanvasTexture {
  const { x0, x1, y0, y1 } = M.windows.container, { drift, corner, haze } = M.neon.window, canvas = document.createElement('canvas'), g = canvas.getContext('2d')!, k = 400, rnd = seeded(1986);
  const w = canvas.width = Math.round((x1 - x0) * k), h = canvas.height = Math.round((y1 - y0) * k), image = g.createImageData(w, h), waves = Array.from({ length: 6 }, (_, i) => [(i + 1) * (1.6 + rnd()), rnd() * 7, 1 / (i + 1.5)] as const);
  const wave = (t: number, shift: number) => waves.reduce((s, [f, p, a]) => s + Math.sin(t * f + p + shift) * a, 0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / k, up = (h - y) / k, side = Math.min(x, w - x) / k, top = y / k;
    // Mennyire van a hó határán belül, méterben: a párkányi kupac a sarkok felé magasabb.
    const bank = drift + corner * Math.exp(-side / 0.16) + 0.018 * wave(u * 6, 0) - up, rim = 0.022 + 0.008 * wave((u + up) * 9, 2) - Math.min(side, top);
    const edge = (d: number, soft: number) => Math.min(1, Math.max(0, d / soft + 0.5)), snow = Math.max(edge(bank, 0.03), 0.85 * edge(rim, 0.03));
    // A hó fölött vékony, szemcsés zúzmara, befelé elfogyva.
    const frost = haze * Math.max(Math.exp(bank / 0.13), Math.exp(rim / 0.09)) * (0.45 + 0.55 * rnd()), a = Math.min(1, Math.max(snow * (0.9 + 0.1 * rnd()), frost)), i = (y * w + x) * 4, light = 205 + 50 * rnd() * (0.4 + 0.6 * snow);
    image.data[i] = image.data[i + 1] = image.data[i + 2] = light; image.data[i + 3] = a * 255;
  }
  g.putImageData(image, 0, 0);
  return finish(canvas);
}

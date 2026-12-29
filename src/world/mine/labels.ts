import { CanvasTexture, SRGBColorSpace } from 'three';
import { MINE as M } from '../../config';
import { TEXTS4 } from '../../story/chapter4/texts.hu';
import { seeded } from '../random';
import { TAG_BOARD as B } from './pieces';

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

/** A bilétatábla számai a kampók alatti lapocskákon. A lefestett helyen festék van, szám nélkül. */
export function tagTexture(): CanvasTexture {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!, k = 1000, rnd = seeded(301);
  canvas.width = Math.round(B.w * k); canvas.height = Math.round(B.h * k);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "700 21px 'Arial Narrow', Arial, sans-serif";
  for (let i = 0; i < B.columns * B.rows; i++) {
    const x = (B.w / 2 + ((i % B.columns) - (B.columns - 1) / 2) * B.dx) * k, y = (B.first + 0.0735 + Math.floor(i / B.columns) * B.dy) * k;
    if (i !== B.painted) { g.fillStyle = `rgb(28 25 22 / ${0.7 + rnd() * 0.25})`; g.fillText(String(B.from + i), x, y); continue; }
    g.fillStyle = '#3c4a40';
    for (let n = 0; n < 5; n++) g.fillRect(x - 50 + rnd() * 6, y - 15 + n * 5, 92 + rnd() * 8, 8);
  }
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

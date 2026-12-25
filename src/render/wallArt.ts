import { CanvasTexture, DirectionalLight, Group, HemisphereLight, MathUtils, type Object3D, PerspectiveCamera, Scene, SRGBColorSpace, type Texture, type WebGLRenderer } from 'three';
import { ART, ART_SIZE, type ArtId, WALL_PORTRAITS as P } from '../config';
import { seeded } from '../world/random';
import { createMiner, disposeModel } from '../world/faces';
import { renderCutout } from './cutout';

type G = CanvasRenderingContext2D;
type Point = readonly [number, number];

const fill = (g: G, color: string | CanvasGradient, x: number, y: number, w: number, h: number) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
const down = (g: G, y0: number, y1: number, ...stops: readonly (readonly [number, string])[]) => {
  const s = g.createLinearGradient(0, y0, 0, y1);
  for (const [at, c] of stops) s.addColorStop(at, c);
  return s;
};
function shape(g: G, color: string, points: readonly Point[]): void {
  g.fillStyle = color;
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}
function oval(g: G, color: string, x: number, y: number, rx: number, ry: number, turn = 0): void {
  g.fillStyle = color;
  g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); g.fill();
}
function line(g: G, color: string, width: number, ...points: readonly Point[]): void {
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
}
/** Hegyvonal: több hullám összege, alul kitöltve. */
function ridge(g: G, color: string | CanvasGradient, w: number, h: number, base: number, rise: number, seed: number): void {
  g.fillStyle = color;
  g.beginPath(); g.moveTo(0, h);
  for (let x = 0; x <= w; x += 6) g.lineTo(x, base - rise * (0.5 + 0.3 * Math.sin(x / 71 + seed) + 0.22 * Math.sin(x / 31 + seed * 3) + 0.06 * Math.sin(x / 9 + seed * 7)));
  g.lineTo(w, h); g.closePath(); g.fill();
}
function pine(g: G, x: number, y: number, h: number, color: string, snow?: string): void {
  for (let i = 0; i < 5; i++) {
    const top = y - h * (1 - i * 0.17), low = top + h * 0.33, half = h * (0.07 + i * 0.042);
    shape(g, color, [[x, top], [x + half, low], [x + half * 0.4, low - h * 0.03], [x, low], [x - half * 0.4, low - h * 0.03], [x - half, low]]);
    if (snow) shape(g, snow, [[x, top], [x + half * 0.75, low - h * 0.05], [x + half * 0.1, low - h * 0.12], [x - half * 0.5, low - h * 0.07]]);
  }
}

/** Ecsetvonások: a kép saját színeiből rakott rövid foltok. */
function brush(g: G, w: number, h: number, seed: number): void {
  const at = g.getTransform(), { data, width } = g.getImageData(at.e, at.f, w, h), rnd = seeded(seed);
  for (let i = 0; i < 5200; i++) {
    const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h), k = (y * width + x) * 4, b = 0.88 + rnd() * 0.26;
    g.globalAlpha = 0.55;
    oval(g, `rgb(${data[k]! * b} ${data[k + 1]! * b} ${data[k + 2]! * b})`, x, y, 3 + rnd() * 7, 1.5 + rnd() * 2, (rnd() - 0.5) * 1.6);
  }
  g.globalAlpha = 1;
  // Sárgult lakk.
  fill(g, 'rgb(120 80 20 / 0.13)', 0, 0, w, h);
}

function house(g: G, x: number, y: number, s: number, wall: string, roof: string, light?: string): void {
  fill(g, wall, x, y - s * 0.5, s, s * 0.5);
  shape(g, roof, [[x - s * 0.1, y - s * 0.47], [x + s * 0.2, y - s * 0.95], [x + s * 0.85, y - s * 0.95], [x + s * 1.1, y - s * 0.47]]);
  fill(g, roof, x + s * 0.65, y - s * 1.1, s * 0.1, s * 0.2);
  if (light) for (const e of [0.18, 0.62]) fill(g, light, x + s * e, y - s * 0.36, s * 0.17, s * 0.18);
}

const painters: Partial<Record<ArtId, (g: G, w: number, h: number) => void>> = {
  plain: (g, w, h) => fill(g, '#fff', 0, 0, w, h),

  /** Világos erezet, amelyet a csúcsszín festi meg. */
  grain(g, w, h) {
    const rnd = seeded(7), image = g.createImageData(w, h), row = Array.from({ length: h }, () => rnd());
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const wave = y + 7 * Math.sin(x / 83 + y / 61) + 3 * Math.sin(x / 29 + 2), r = Math.floor(wave + h) % h;
      const ring = 0.5 + 0.5 * Math.sin(wave * 0.42 + 3 * Math.sin(wave * 0.061)), fibre = row[r]! * 0.5 + row[(r * 7 + 3) % h]! * 0.5;
      const v = 255 * (0.7 + 0.16 * ring + 0.14 * fibre), k = (y * w + x) * 4;
      image.data[k] = v; image.data[k + 1] = v * 0.97; image.data[k + 2] = v * 0.92; image.data[k + 3] = 255;
    }
    const at = g.getTransform();
    g.putImageData(image, at.e, at.f);
    for (let i = 0; i < 5; i++) { const x = rnd() * w, y = rnd() * h; oval(g, 'rgb(70 45 25 / 0.35)', x, y, 9, 4); oval(g, 'rgb(40 25 12 / 0.5)', x, y, 4, 2); }
  },

  /** Fali szőnyeg: szarvas a hegyi tónál, mintás szegéllyel. */
  stag(g, w, h) {
    fill(g, down(g, 0, h, [0, '#c49a56'], [0.35, '#cfae6c'], [0.6, '#7f8a54'], [1, '#3e4a28']), 0, 0, w, h);
    oval(g, '#ead08e', w * 0.63, h * 0.27, 40, 40);
    ridge(g, '#8c7f5e', w, h, h * 0.52, h * 0.34, 1.2);
    ridge(g, '#6d6e4c', w, h, h * 0.56, h * 0.2, 4.1);
    fill(g, down(g, h * 0.55, h * 0.72, [0, '#b9a56a'], [1, '#6d7f6c']), 0, h * 0.55, w, h * 0.17);
    for (let i = 0; i < 16; i++) line(g, 'rgb(236 214 152 / 0.5)', 3, [w * (0.3 + (i * 37 % 45) / 100), h * (0.57 + i * 0.009)], [w * (0.38 + (i * 37 % 45) / 100), h * (0.57 + i * 0.009)]);
    ridge(g, down(g, h * 0.66, h, [0, '#5c6a34'], [1, '#33401f']), w, h, h * 0.76, h * 0.09, 2.2);
    for (const [x, s] of [[0.1, 0.62], [0.17, 0.5], [0.06, 0.44], [0.9, 0.66], [0.83, 0.48], [0.95, 0.5]] as const) pine(g, w * x, h * (0.74 + s * 0.16), h * s, x < 0.5 ? '#2c3a20' : '#27351e');
    deer(g, w * 0.43, h * 0.86, h * 0.5, true);
    deer(g, w * 0.67, h * 0.87, h * 0.33, false);
    for (let i = 0; i < 46; i++) line(g, i % 3 ? '#77833c' : '#9a9448', 3, [w * ((i * 61 % 100) / 100), h * 0.93], [w * ((i * 61 % 100) / 100) + (i % 5) * 3 - 6, h * (0.87 - (i % 4) * 0.01)]);
    const b = 62;
    for (const [x, y, bw, bh] of [[0, 0, w, b], [0, h - b, w, b], [0, 0, b, h], [w - b, 0, b, h]] as const) fill(g, '#5e1d1a', x, y, bw, bh);
    const motif = (x: number, y: number) => { shape(g, '#c59b4e', [[x, y - 20], [x + 20, y], [x, y + 20], [x - 20, y]]); shape(g, '#2f3d28', [[x, y - 12], [x + 12, y], [x, y + 12], [x - 12, y]]); oval(g, '#d9bc7a', x, y, 4, 4); };
    for (let i = 0; i <= 18; i++) for (const y of [b / 2, h - b / 2]) motif(b / 2 + (i * (w - b)) / 18, y);
    for (let i = 1; i < 11; i++) for (const x of [b / 2, w - b / 2]) motif(x, b / 2 + (i * (h - b)) / 11);
    g.strokeStyle = '#c59b4e'; g.lineWidth = 5; g.strokeRect(b, b, w - 2 * b, h - 2 * b); g.strokeRect(4, 4, w - 8, h - 8);
    weave(g, w, h);
  },

  /** Torontáli jellegű szőttes lépcsős rombuszokkal. */
  kilim(g, w, h) {
    const n = 8, colors = ['#6b1f1b', '#1f2a3a', '#c7a65f', '#8d3a22', '#2f4a36', '#d9cba6'];
    for (let y = 0; y < h; y += n) for (let x = 0; x < w; x += n) {
      const cx = Math.abs(((x + n / 2) % 256) - 128) / n, cy = Math.abs(((y - 64 + n / 2 + 512) % 256) - 128) / n, d = Math.floor((cx + cy) / 2) , edge = Math.min(x, y, w - n - x, h - n - y) / n;
      let c = d < 1 ? 5 : d < 2 ? 1 : d < 3 ? 2 : d < 5 ? 3 : d < 6 ? 5 : d < 7 ? 4 : 0;
      if (d > 11) c = 2; else if (d > 10) c = 1;
      if (edge < 8) c = edge < 1 ? 1 : edge < 2 ? 2 : edge >= 7 ? 2 : (Math.floor((x + y) / n) % 8 < 4) === (Math.floor((x - y + 4096) / n) % 8 < 4) ? 4 : 0;
      fill(g, colors[c]!, x, y, n, n);
    }
    weave(g, w, h);
  },

  /** Hímzett falvédő, felirat nélkül. */
  cloth(g, w, h) {
    fill(g, '#ddd6c2', 0, 0, w, h);
    const flower = (x: number, y: number, r: number, c: string) => {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; oval(g, c, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.42, r * 0.3, a); }
      oval(g, '#d3a033', x, y, r * 0.27, r * 0.27);
    };
    const leafy = (x0: number, y0: number, x1: number, y1: number, bend: number) => {
      g.strokeStyle = '#3f6b3a'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + bend, x1, y1); g.stroke();
      for (let t = 0.2; t < 0.95; t += 0.16) {
        const x = MathUtils.lerp(x0, x1, t), y = MathUtils.lerp(y0, y1, t) + 2 * bend * t * (1 - t);
        oval(g, '#4a7a42', x, y - 11, 5, 12, 0.6); oval(g, '#3f6b3a', x, y + 11, 5, 12, -0.6);
      }
    };
    for (const e of [-1, 1]) {
      const c = w / 2;
      leafy(c + e * 40, h * 0.52, c + e * 270, h * 0.4, -70 * 1); leafy(c + e * 40, h * 0.58, c + e * 260, h * 0.72, 60);
      flower(c + e * 278, h * 0.4, 42, '#a3261f'); flower(c + e * 264, h * 0.73, 34, '#2f4f8a'); flower(c + e * 160, h * 0.3, 26, '#b8452f'); flower(c + e * 150, h * 0.76, 24, '#a3261f');
      // Madárpár.
      oval(g, '#2f4f8a', c + e * 92, h * 0.5, 30, 17, e * -0.35); oval(g, '#2f4f8a', c + e * 66, h * 0.455, 12, 11); shape(g, '#d3a033', [[c + e * 56, h * 0.45], [c + e * 44, h * 0.465], [c + e * 57, h * 0.475]]);
      shape(g, '#a3261f', [[c + e * 112, h * 0.51], [c + e * 156, h * 0.57], [c + e * 146, h * 0.62], [c + e * 104, h * 0.54]]); oval(g, '#fff', c + e * 63, h * 0.45, 2.5, 2.5);
    }
    shape(g, '#a3261f', Array.from({ length: 40 }, (_, i): Point => { const a = (i / 40) * Math.PI * 2; return [w / 2 + 2.7 * 16 * Math.sin(a) ** 3, h * 0.53 - 2.7 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; }));
    flower(w / 2, h * 0.52, 17, '#ddd6c2');
    for (let x = 18; x < w; x += 36) for (const y of [20, h - 20]) { oval(g, '#a3261f', x, y, 12, 7); oval(g, '#ddd6c2', x, y, 5, 3); oval(g, '#2f4f8a', x + 18, y, 4, 4); }
    for (let y = 44; y < h - 30; y += 36) for (const x of [18, w - 18]) { oval(g, '#a3261f', x, y, 7, 12); oval(g, '#ddd6c2', x, y, 3, 5); }
    weave(g, w, h);
  },

  winter(g, w, h) {
    fill(g, down(g, 0, h * 0.6, [0, '#5b6f92'], [0.6, '#c9a08a'], [1, '#e6c79c']), 0, 0, w, h);
    ridge(g, '#8893a8', w, h, h * 0.5, h * 0.24, 0.6); ridge(g, '#5f6d82', w, h, h * 0.56, h * 0.13, 3.4);
    ridge(g, down(g, h * 0.5, h, [0, '#d3d6de'], [1, '#a9b6cc']), w, h, h * 0.68, h * 0.12, 5.2);
    for (const [x, s] of [[0.08, 0.5], [0.17, 0.38], [0.88, 0.6], [0.78, 0.4], [0.95, 0.44]] as const) pine(g, w * x, h * (0.66 + s * 0.3), h * s, '#2e4238', '#cfd8e2');
    house(g, w * 0.4, h * 0.76, 118, '#c9b08a', '#dfe4ea', '#f7c55a');
    line(g, 'rgb(230 230 235 / 0.7)', 9, [w * 0.523, h * 0.47], [w * 0.55, h * 0.38], [w * 0.53, h * 0.3]);
    shape(g, '#bcae9c', [[w * 0.46, h * 0.77], [w * 0.5, h * 0.77], [w * 0.62, h], [w * 0.44, h]]);
    for (let i = 0; i < 9; i++) line(g, '#5a4636', 4, [w * (0.6 + i * 0.022), h * (0.8 + i * 0.012)], [w * (0.6 + i * 0.022), h * (0.72 + i * 0.012)]);
    brush(g, w, h, 11);
  },
  lake(g, w, h) {
    fill(g, down(g, 0, h * 0.55, [0, '#3f587a'], [0.55, '#c98a5c'], [1, '#f2cc80']), 0, 0, w, h);
    for (let i = 0; i < 9; i++) oval(g, 'rgb(240 190 130 / 0.45)', w * (0.1 + i * 0.1), h * (0.14 + (i % 3) * 0.07), 70, 9);
    oval(g, '#ffe8a8', w * 0.62, h * 0.45, 24, 24);
    ridge(g, '#5d5a72', w, h, h * 0.56, h * 0.17, 2.7); ridge(g, '#45506a', w, h, h * 0.57, h * 0.08, 6.1);
    fill(g, down(g, h * 0.55, h, [0, '#dba86c'], [0.35, '#6f7f8a'], [1, '#2f4860']), 0, h * 0.55, w, h * 0.45);
    for (let i = 0; i < 40; i++) line(g, 'rgb(255 224 160 / 0.55)', 3, [w * 0.62 - 6 - i * 1.3 * Math.abs(Math.sin(i * 3)), h * (0.56 + i * 0.01)], [w * 0.62 + 8 + i * 1.4 * Math.abs(Math.sin(i * 5)), h * (0.56 + i * 0.01)]);
    for (const [x, y, s] of [[0.3, 0.68, 62], [0.46, 0.6, 30]] as const) {
      shape(g, '#efe3c6', [[w * x, h * y - s * 1.7], [w * x + s * 0.75, h * y - s * 0.12], [w * x, h * y - s * 0.12]]);
      shape(g, '#d9c8a2', [[w * x - 4, h * y - s * 1.4], [w * x - 4, h * y - s * 0.12], [w * x - s * 0.5, h * y - s * 0.12]]);
      shape(g, '#4a2c1c', [[w * x - s * 0.7, h * y - s * 0.06], [w * x + s * 0.85, h * y - s * 0.06], [w * x + s * 0.55, h * y + s * 0.18], [w * x - s * 0.5, h * y + s * 0.18]]);
    }
    for (let i = 0; i < 34; i++) line(g, i % 2 ? '#3c4a2a' : '#6a6a34', 5, [w * 0.78 + i * 4.6, h], [w * 0.77 + i * 4.6 + (i % 5) * 4, h * (0.72 + ((i * 7) % 11) * 0.012)]);
    brush(g, w, h, 23);
  },
  stillLife(g, w, h) {
    fill(g, down(g, 0, h, [0, '#2a1e16'], [0.6, '#46301f'], [1, '#2c1c12']), 0, 0, w, h);
    shape(g, '#7a5a38', [[0, h * 0.7], [w, h * 0.66], [w, h], [0, h]]);
    shape(g, '#c9bfa6', [[w * 0.1, h * 0.69], [w * 0.62, h * 0.67], [w * 0.7, h], [w * 0.22, h]]);
    // Kancsó, tál, gyümölcsök.
    oval(g, '#6a3a22', w * 0.72, h * 0.5, 54, 74); fill(g, '#6a3a22', w * 0.72 - 26, h * 0.24, 52, 66); oval(g, '#8a5232', w * 0.68, h * 0.46, 16, 44); oval(g, '#2a160c', w * 0.72, h * 0.245, 26, 8);
    g.strokeStyle = '#6a3a22'; g.lineWidth = 12; g.beginPath(); g.arc(w * 0.88, h * 0.42, 32, -1.7, 1.7); g.stroke();
    const fruit = (x: number, y: number, r: number, a: string, b: string) => { oval(g, a, x, y, r, r * 0.94); oval(g, b, x - r * 0.28, y - r * 0.3, r * 0.4, r * 0.32); };
    fruit(w * 0.22, h * 0.62, 34, '#8a1f18', '#d05a3c'); fruit(w * 0.38, h * 0.6, 36, '#b07a24', '#e8bd5a'); fruit(w * 0.3, h * 0.52, 33, '#9c2a1c', '#dd6b48'); fruit(w * 0.5, h * 0.63, 32, '#7a8a34', '#bac66a');
    shape(g, '#4f6f8a', [[w * 0.08, h * 0.65], [w * 0.62, h * 0.65], [w * 0.5, h * 0.8], [w * 0.2, h * 0.8]]); fill(g, '#86a2b4', w * 0.08, h * 0.645, w * 0.54, 7);
    for (let i = 0; i < 16; i++) fruit(w * 0.66 + (i % 5) * 15 + (Math.floor(i / 5) % 2) * 8, h * 0.76 + Math.floor(i / 5) * 14, 10, '#3a1f3c', '#8a6a94');
    fruit(w * 0.16, h * 0.86, 30, '#8a1f18', '#d05a3c');
    brush(g, w, h, 31);
  },
  church(g, w, h) {
    fill(g, down(g, 0, h * 0.7, [0, '#7d98ae'], [1, '#e2cfa0']), 0, 0, w, h);
    ridge(g, '#8a9474', w, h, h * 0.62, h * 0.14, 1.9);
    ridge(g, '#a8904a', w, h, h * 0.76, h * 0.07, 4.4);
    fill(g, '#dccfae', w * 0.44, h * 0.3, 54, h * 0.42); fill(g, '#c9b78e', w * 0.44 + 38, h * 0.3, 16, h * 0.42);
    shape(g, '#5e3326', [[w * 0.42, h * 0.31], [w * 0.44 + 27, h * 0.09], [w * 0.44 + 62, h * 0.31]]);
    line(g, '#3a2a20', 3, [w * 0.44 + 27, h * 0.09], [w * 0.44 + 27, h * 0.04]); line(g, '#3a2a20', 3, [w * 0.44 + 20, h * 0.058], [w * 0.44 + 34, h * 0.058]);
    fill(g, '#3a3026', w * 0.44 + 17, h * 0.37, 18, 34);
    fill(g, '#dccfae', w * 0.44 + 50, h * 0.53, 108, h * 0.19); shape(g, '#7a4030', [[w * 0.44 + 46, h * 0.54], [w * 0.44 + 70, h * 0.42], [w * 0.44 + 150, h * 0.42], [w * 0.44 + 168, h * 0.54]]);
    for (let i = 0; i < 3; i++) fill(g, '#4a3a2c', w * 0.44 + 68 + i * 32, h * 0.58, 11, 28);
    house(g, w * 0.06, h * 0.78, 84, '#e3d8bc', '#8a4a32'); house(g, w * 0.74, h * 0.82, 72, '#d9c49a', '#6e3a2a');
    for (const [x, y, r, c] of [[0.36, 0.64, 34, '#b8702a'], [0.3, 0.7, 26, '#c79a34'], [0.93, 0.66, 36, '#a8501f'], [0.04, 0.6, 32, '#c08a2c']] as const) { line(g, '#4a3424', 6, [w * x, h * y], [w * x, h * y + r * 2]); for (let i = 0; i < 9; i++) oval(g, c, w * x + Math.cos(i * 2.4) * r * 0.6, h * y + Math.sin(i * 2.4) * r * 0.6, r * 0.5, r * 0.45); }
    shape(g, '#cdb27a', [[w * 0.46, h * 0.76], [w * 0.55, h * 0.76], [w * 0.8, h], [w * 0.3, h]]);
    brush(g, w, h, 43);
  },

  wedding(g, w, h) {
    fill(g, down(g, 0, h, [0, '#8d8d8d'], [1, '#6a6a6a']), 0, 0, w, h);
    // Templomkapu lépcsővel.
    fill(g, '#a8a8a8', w * 0.1, 0, w * 0.8, h * 0.8); oval(g, '#2c2c2c', w / 2, h * 0.24, w * 0.29, h * 0.17); fill(g, '#2c2c2c', w * 0.21, h * 0.24, w * 0.58, h * 0.56);
    for (let i = 0; i < 4; i++) fill(g, i % 2 ? '#8b8b8b' : '#9e9e9e', w * (0.08 - i * 0.03), h * (0.8 + i * 0.045), w * (0.84 + i * 0.06), h * 0.045);
    person(g, w * 0.41, h * 0.87, h * 0.64, 'groom'); person(g, w * 0.61, h * 0.87, h * 0.58, 'bride');
  },
  girl(g, w, h) {
    fill(g, down(g, 0, h, [0, '#b9b9b9'], [0.6, '#a4a4a4'], [1, '#6f6f6f']), 0, 0, w, h);
    for (let i = 0; i < 9; i++) fill(g, i % 2 ? '#7f7f7f' : '#8b8b8b', i * w * 0.115, h * 0.42, w * 0.095, h * 0.4);
    fill(g, '#747474', 0, h * 0.5, w, 9); fill(g, '#747474', 0, h * 0.72, w, 9);
    for (let i = 0; i < 40; i++) oval(g, i % 2 ? '#5c5c5c' : '#777', (i * 53) % w, h * 0.86 + ((i * 29) % 50), 18, 6);
    person(g, w * 0.5, h * 0.95, h * 0.74, 'girl');
  },
  family(g, w, h) {
    fill(g, '#bdbdbd', 0, 0, w, h);
    fill(g, '#cfcfcf', w * 0.08, h * 0.2, w * 0.84, h * 0.62); shape(g, '#5f5f5f', [[0, h * 0.24], [w * 0.1, 0], [w * 0.9, 0], [w, h * 0.24]]);
    for (const x of [0.16, 0.72]) { fill(g, '#6d6d6d', w * x - 6, h * 0.34 - 6, 82, 102); fill(g, '#2e2e2e', w * x, h * 0.34, 70, 90); fill(g, '#dcdcdc', w * x + 32, h * 0.34, 5, 90); fill(g, '#dcdcdc', w * x, h * 0.34 + 40, 70, 5); }
    fill(g, '#4a4a4a', w * 0.45, h * 0.32, 66, h * 0.5); fill(g, '#8a8a8a', 0, h * 0.8, w, h * 0.2);
    for (let i = 0; i < 70; i++) oval(g, i % 2 ? '#7a7a7a' : '#979797', (i * 97) % w, h * 0.83 + ((i * 31) % 66), 20, 5);
    person(g, w * 0.38, h * 0.95, h * 0.72, 'man'); person(g, w * 0.6, h * 0.95, h * 0.65, 'woman'); person(g, w * 0.49, h * 0.97, h * 0.43, 'girl');
  },
  mine(g, w, h) {
    fill(g, down(g, 0, h, [0, '#8f8f8f'], [0.7, '#c9c9c9'], [1, '#a0a0a0']), 0, 0, w, h);
    ridge(g, '#8b8b8b', w, h, h * 0.68, h * 0.2, 2.4);
    // Aknatorony két kerékkel, rácsozattal.
    const x = w * 0.46, top = h * 0.12, foot = h * 0.8;
    for (const [a, b] of [[-34, -62], [34, 62], [34, 190]] as const) line(g, '#1f1f1f', 10, [x + a, top + 40], [x + b, foot]);
    for (let i = 0; i < 6; i++) { const y0 = top + 60 + i * 38, y1 = y0 + 38, s = (y: number) => 34 + ((y - top - 40) / (foot - top - 40)) * 28; line(g, '#262626', 4, [x - s(y0), y0], [x + s(y1), y1]); line(g, '#262626', 4, [x + s(y0), y0], [x - s(y1), y1]); line(g, '#262626', 5, [x - s(y1), y1], [x + s(y1), y1]); }
    for (const e of [-1, 1]) { g.strokeStyle = '#161616'; g.lineWidth = 7; g.beginPath(); g.arc(x + e * 30, top + 18, 29, 0, Math.PI * 2); g.stroke(); for (let i = 0; i < 4; i++) line(g, '#161616', 2.5, [x + e * 30 + Math.cos(i * 0.785) * 28, top + 18 + Math.sin(i * 0.785) * 28], [x + e * 30 - Math.cos(i * 0.785) * 28, top + 18 - Math.sin(i * 0.785) * 28]); }
    line(g, '#333', 2.5, [x + 58, top + 12], [w * 0.86, h * 0.6]);
    fill(g, '#565656', w * 0.68, h * 0.55, w * 0.28, h * 0.27); shape(g, '#343434', [[w * 0.66, h * 0.56], [w * 0.7, h * 0.46], [w * 0.94, h * 0.46], [w * 0.98, h * 0.56]]);
    fill(g, '#4a4a4a', w * 0.05, h * 0.6, w * 0.26, h * 0.22); shape(g, '#303030', [[w * 0.03, h * 0.61], [w * 0.18, h * 0.5], [w * 0.33, h * 0.61]]);
    for (let i = 0; i < 4; i++) fill(g, '#c2c2c2', w * (0.71 + i * 0.06), h * 0.63, 17, 30);
    fill(g, '#5a5a5a', w * 0.25, h * 0.28, 22, h * 0.4); for (let i = 0; i < 9; i++) oval(g, 'rgb(90 90 90 / 0.35)', w * 0.25 + 10 - i * 14, h * (0.26 - i * 0.02), 14 + i * 4, 10 + i * 2.5);
    fill(g, '#6f6f6f', 0, h * 0.8, w, h * 0.2);
    for (const y of [0.88, 0.93]) line(g, '#2a2a2a', 4, [0, h * y], [w, h * (y - 0.03)]);
    for (let i = 0; i < 3; i++) { const cx = w * (0.14 + i * 0.12), cy = h * 0.885 - i * 2; shape(g, '#2b2b2b', [[cx - 28, cy - 32], [cx + 28, cy - 32], [cx + 21, cy], [cx - 21, cy]]); oval(g, '#111', cx, cy - 32, 24, 9); }
  },
  sled(g, w, h) {
    fill(g, down(g, 0, h, [0, '#9d9d9d'], [0.5, '#c6c6c6'], [1, '#e2e2e2']), 0, 0, w, h);
    ridge(g, '#8a8a8a', w, h, h * 0.45, h * 0.16, 3.1);
    for (const [x, s] of [[0.08, 0.42], [0.2, 0.3], [0.9, 0.46], [0.78, 0.3]] as const) pine(g, w * x, h * 0.56, h * s, '#474747', '#c4c4c4');
    shape(g, '#e0e0e0', [[0, h * 0.5], [w, h * 0.62], [w, h], [0, h]]);
    // Szánkó, rajta gyerek sapkában.
    line(g, '#3a3a3a', 7, [w * 0.3, h * 0.86], [w * 0.68, h * 0.9], [w * 0.75, h * 0.83]); line(g, '#4a4a4a', 9, [w * 0.33, h * 0.78], [w * 0.68, h * 0.81]);
    for (const x of [0.38, 0.6]) line(g, '#3a3a3a', 5, [w * x, h * 0.79], [w * x, h * 0.875]);
    oval(g, '#383838', w * 0.45, h * 0.64, 40, 58); line(g, '#383838', 26, [w * 0.48, h * 0.75], [w * 0.62, h * 0.72], [w * 0.67, h * 0.8]); line(g, '#444', 18, [w * 0.45, h * 0.57], [w * 0.55, h * 0.66], [w * 0.63, h * 0.65]);
    head(g, w * 0.47, h * 0.42, 30, 'child'); oval(g, '#5a5a5a', w * 0.465, h * 0.355, 32, 21); oval(g, '#d6d6d6', w * 0.46, h * 0.285, 11, 10); line(g, '#cfcfcf', 13, [w * 0.41, h * 0.5], [w * 0.52, h * 0.51]);
  },
};

function weave(g: G, w: number, h: number): void {
  for (let y = 0; y < h; y += 4) fill(g, `rgb(0 0 0 / ${y % 8 ? 0.13 : 0.05})`, 0, y, w, 2);
  for (let x = 0; x < w; x += 5) fill(g, 'rgb(255 240 200 / 0.05)', x, 0, 2, h);
}

/** Álló szarvas balra nézve; a `stag` agancsos. */
function deer(g: G, x: number, y: number, s: number, stag: boolean): void {
  const c = '#6e4526', dark = '#4c2e18', light = '#9a6c40', at = (px: number, py: number): Point => [x + px * s, y - py * s];
  for (const [a, b, d] of [[-0.2, -0.17, dark], [0.27, 0.31, dark], [-0.12, -0.13, c], [0.2, 0.2, c]] as const) { line(g, d, s * 0.055, at(a, 0.45), at(a + 0.02, 0.24)); line(g, d, s * 0.034, at(a + 0.02, 0.24), at(b, 0)); }
  oval(g, c, x + 0.04 * s, y - 0.52 * s, s * 0.32, s * 0.145); oval(g, c, x + 0.24 * s, y - 0.54 * s, s * 0.14, s * 0.15); oval(g, light, x + 0.03 * s, y - 0.44 * s, s * 0.22, s * 0.05);
  shape(g, c, [at(-0.27, 0.42), at(-0.06, 0.62), at(-0.24, 0.96), at(-0.36, 0.88)]);
  if (stag) shape(g, dark, [at(-0.28, 0.4), at(-0.18, 0.44), at(-0.29, 0.82), at(-0.36, 0.82)]);
  oval(g, c, x - 0.35 * s, y - 0.91 * s, s * 0.115, s * 0.058, -0.32); oval(g, dark, x - 0.45 * s, y - 0.878 * s, s * 0.022, s * 0.02); oval(g, '#14100c', x - 0.345 * s, y - 0.93 * s, s * 0.013, s * 0.013);
  oval(g, light, x - 0.22 * s, y - 0.985 * s, s * 0.06, s * 0.022, -0.5); line(g, light, s * 0.035, at(0.36, 0.58), at(0.38, 0.5));
  if (!stag) return;
  for (const e of [0, 1]) {
    const o = e * 0.09, k = e ? '#5a3f26' : '#3f2a18', p = (px: number, py: number) => at(px + o, py);
    line(g, k, s * 0.026, p(-0.32, 0.97), p(-0.36, 1.12), p(-0.3, 1.3), p(-0.17, 1.42));
    for (const [a, b, u, v] of [[-0.35, 1.06, -0.47, 1.13], [-0.35, 1.16, -0.46, 1.27], [-0.3, 1.3, -0.36, 1.43], [-0.24, 1.36, -0.24, 1.49]] as const) line(g, k, s * 0.018, p(a, b), p(u, v));
  }
}

/** Arc régi, apró fényképre: árnyékolt fej, haj, sejtetett vonások. */
function head(g: G, x: number, y: number, r: number, kind: 'man' | 'woman' | 'child'): void {
  const skin = g.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r * 1.15);
  skin.addColorStop(0, '#e6e6e6'); skin.addColorStop(0.7, '#bdbdbd'); skin.addColorStop(1, '#7d7d7d');
  g.fillStyle = skin;
  g.beginPath(); g.ellipse(x, y, r * 0.76, r, 0, 0, Math.PI * 2); g.fill();
  for (const e of [-1, 1]) { oval(g, 'rgb(40 40 40 / 0.35)', x + e * r * 0.3, y - r * 0.08, r * 0.19, r * 0.12); oval(g, '#2b2b2b', x + e * r * 0.3, y - r * 0.05, r * 0.075, r * 0.055); line(g, 'rgb(40 40 40 / 0.7)', r * 0.06, [x + e * r * 0.44, y - r * 0.22], [x + e * r * 0.16, y - r * 0.25]); }
  line(g, 'rgb(60 60 60 / 0.4)', r * 0.07, [x + r * 0.04, y], [x + r * 0.08, y + r * 0.26], [x - r * 0.04, y + r * 0.3]);
  line(g, 'rgb(50 50 50 / 0.75)', r * 0.07, [x - r * 0.2, y + r * 0.52], [x, y + r * 0.56], [x + r * 0.2, y + r * 0.5]);
  oval(g, 'rgb(50 50 50 / 0.2)', x, y + r * 0.8, r * 0.4, r * 0.14);
  if (kind === 'man') { g.fillStyle = '#2f2f2f'; g.beginPath(); g.ellipse(x, y - r * 0.42, r * 0.8, r * 0.68, 0, Math.PI, Math.PI * 2); g.fill(); }
}

function person(g: G, x: number, foot: number, tall: number, kind: 'groom' | 'bride' | 'man' | 'woman' | 'girl'): void {
  const r = tall * (kind === 'girl' ? 0.082 : 0.066), top = foot - tall + r, at = (px: number, py: number): Point => [x + px * tall, foot - tall + py * tall];
  oval(g, 'rgb(20 20 20 / 0.35)', x + tall * 0.05, foot, tall * 0.19, tall * 0.02);
  if (kind === 'groom' || kind === 'man') {
    const suit = kind === 'groom' ? '#1d1d1d' : '#4a4a4a', leg = kind === 'groom' ? '#222' : '#383838';
    for (const e of [-1, 1]) { shape(g, leg, [at(e * 0.005, 0.5), at(e * 0.1, 0.5), at(e * 0.085, 0.97), at(e * 0.025, 0.97)]); oval(g, '#121212', x + e * tall * 0.062, foot - tall * 0.018, tall * 0.045, tall * 0.018); line(g, suit, tall * 0.058, at(e * 0.115, 0.2), at(e * 0.145, 0.36), at(e * 0.125, 0.5)); oval(g, '#c4c4c4', x + e * tall * 0.125, foot - tall * 0.47, tall * 0.022, tall * 0.028); }
    shape(g, suit, [at(-0.05, 0.15), at(0.05, 0.15), at(0.14, 0.19), at(0.115, 0.56), at(-0.115, 0.56), at(-0.14, 0.19)]);
    shape(g, '#e4e4e4', [at(-0.035, 0.15), at(0.035, 0.15), at(0, 0.3)]); shape(g, kind === 'groom' ? '#ededed' : '#2a2a2a', [at(-0.01, 0.165), at(0.01, 0.165), at(0.007, 0.27), at(-0.007, 0.27)]);
    head(g, x, top, r, 'man');
  } else {
    const bride = kind === 'bride', dress = bride ? '#e2e2e2' : kind === 'girl' ? '#c6c6c6' : '#5e5e5e', fold = bride ? '#b9b9b9' : kind === 'girl' ? '#9a9a9a' : '#454545', hem = kind === 'girl' ? 0.72 : bride ? 0.99 : 0.82;
    if (bride) shape(g, 'rgb(225 225 225 / 0.55)', [at(-0.06, 0.02), at(0.06, 0.02), at(0.2, 0.94), at(-0.2, 0.94)]);
    if (!bride) for (const e of [-1, 1]) { line(g, '#c9c9c9', tall * 0.042, at(e * 0.05, hem - 0.03), at(e * 0.048, 0.94)); oval(g, '#262626', x + e * tall * 0.055, foot - tall * 0.025, tall * 0.036, tall * 0.024); }
    for (const e of [-1, 1]) line(g, dress, tall * 0.045, at(e * 0.09, 0.2), at(e * 0.125, 0.36), at(e * 0.045, 0.43));
    shape(g, dress, [at(-0.04, 0.16), at(0.04, 0.16), at(0.1, 0.19), at(0.07, 0.4), at(bride ? 0.17 : 0.14, hem), at(bride ? -0.17 : -0.14, hem), at(-0.07, 0.4), at(-0.1, 0.19)]);
    for (let i = -2; i <= 2; i++) line(g, fold, tall * 0.008, at(i * 0.024, 0.43), at(i * 0.055, hem - 0.01));
    if (bride) for (let i = 0; i < 9; i++) oval(g, i % 2 ? '#f0f0f0' : '#9f9f9f', x + Math.cos(i * 2.4) * tall * 0.035, foot - tall * 0.565 + Math.sin(i * 2.4) * tall * 0.03, tall * 0.02, tall * 0.018);
    if (!bride && kind === 'woman') shape(g, '#cdcdcd', [at(-0.055, 0.42), at(0.055, 0.42), at(0.09, 0.76), at(-0.09, 0.76)]);
    oval(g, '#3a3a3a', x, top - r * 0.12, r * 0.92, r * 1.02);
    if (kind === 'girl') for (const e of [-1, 1]) { line(g, '#3a3a3a', r * 0.36, [x + e * r * 0.8, top + r * 0.3], [x + e * r * 1.02, top + r * 1.9]); oval(g, '#efefef', x + e * r * 1.02, top + r * 1.8, r * 0.36, r * 0.2); }
    head(g, x, top + r * 0.1, r * 0.92, kind === 'girl' ? 'child' : 'woman');
    if (kind === 'woman') { g.fillStyle = '#7d7d7d'; g.beginPath(); g.ellipse(x, top - r * 0.25, r * 0.98, r * 0.92, 0, Math.PI * 0.95, Math.PI * 2.05); g.fill(); shape(g, '#7d7d7d', [[x - r * 0.98, top - r * 0.2], [x - r * 0.66, top - r * 0.2], [x - r * 0.45, top + r * 1.05], [x - r * 0.75, top + r * 0.9]]); shape(g, '#7d7d7d', [[x + r * 0.98, top - r * 0.2], [x + r * 0.66, top - r * 0.2], [x + r * 0.45, top + r * 1.05], [x + r * 0.75, top + r * 0.9]]); shape(g, '#7d7d7d', [[x - r * 0.6, top + r * 0.95], [x + r * 0.6, top + r * 0.95], [x, top + r * 1.5]]); }
    else if (bride) { g.fillStyle = '#e9e9e9'; g.beginPath(); g.ellipse(x, top - r * 0.5, r * 1, r * 0.75, 0, Math.PI, Math.PI * 2); g.fill(); }
    else { g.fillStyle = '#3a3a3a'; g.beginPath(); g.ellipse(x, top - r * 0.38, r * 0.82, r * 0.62, 0, Math.PI, Math.PI * 2); g.fill(); }
  }
}

const PHOTOS: readonly ArtId[] = ['wedding', 'girl', 'family', 'mine', 'sled', 'antal', 'miner'];

/** Fekete-fehér papírkép: lágy, szemcsés, sötétedő sarkokkal, fehér szegéllyel. */
function develop(g: G, w: number, h: number, seed: number): void {
  const at = g.getTransform();
  // Régi lencse: a rajzolt élek ellágyulnak, a világos részek kicsit szétfolynak.
  const soft = document.createElement('canvas');
  soft.width = w; soft.height = h;
  soft.getContext('2d')!.drawImage(g.canvas, at.e, at.f, w, h, 0, 0, w, h);
  g.filter = 'blur(1.3px)'; g.drawImage(soft, 0, 0);
  g.filter = 'blur(9px)'; g.globalAlpha = 0.28; g.drawImage(soft, 0, 0);
  g.filter = 'none'; g.globalAlpha = 1;
  const image = g.getImageData(at.e, at.f, w, h), { data } = image, rnd = seeded(seed);
  for (let i = 0, n = 0; i < data.length; i += 4, n++) {
    const x = (n % w) / w - 0.5, y = Math.floor(n / w) / h - 0.5;
    let v = (0.3 * data[i]! + 0.55 * data[i + 1]! + 0.15 * data[i + 2]!) / 255;
    v = (v - 0.5) * 1.12 + 0.5;
    v = v * (1 - 0.75 * (x * x + y * y)) + 0.07 * (rnd() - 0.5);
    v = 255 * (0.055 + 0.83 * Math.min(1, Math.max(0, v)));
    data[i] = v; data[i + 1] = v * 0.985; data[i + 2] = v * 0.95;
  }
  g.putImageData(image, at.e, at.f);
  g.strokeStyle = '#dedacf'; g.lineWidth = 18; g.strokeRect(0, 0, w, h);
}

/** Antal arcképe a mellszoborból: ünneplőben, illetve fiatalon, bányászsisakban. */
function portrait(g: G, w: number, h: number, renderer: WebGLRenderer, antal: Object3D, look: (typeof P.looks)[number]): void {
  const back = g.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.42, h * 0.75);
  back.addColorStop(0, '#b4b4b4'); back.addColorStop(1, '#505050');
  fill(g, back, 0, 0, w, h);
  const scene = new Scene(), figure: Group = createMiner(antal, antal, { jacket: look.jacket, disguise: false, tiltDeg: look.tiltDeg, helmet: look.helmet });
  figure.rotation.y = MathUtils.degToRad(look.yawDeg);
  const key = new DirectionalLight(0xffffff, P.light.key);
  key.position.set(P.light.x, P.light.y, P.light.z);
  scene.add(figure, key, new HemisphereLight(0xffffff, 0x555555, P.light.fill));
  const camera = new PerspectiveCamera(P.camera.fovDeg, w / h, 0.1, 10);
  camera.position.set(0, P.camera.y, P.camera.distance);
  g.drawImage(renderCutout(renderer, scene, camera, w, h), 0, 0);
  disposeModel(figure, antal);
}

/** A lakás képei, szőttesei és a faerezet egy közös képen. Antal arcmodellje nélkül a két arckép üres háttér. */
export function drawWallArt(renderer: WebGLRenderer, antal?: Object3D): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ART_SIZE;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const paint = (id: ArtId, draw: (w: number, h: number) => void) => {
    const [x, y, w, h] = ART[id];
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.translate(x, y);
    draw(w, h);
    if (PHOTOS.includes(id)) develop(g, w, h, x + y);
    g.restore();
  };
  for (const [id, draw] of Object.entries(painters) as [ArtId, (g: G, w: number, h: number) => void][]) paint(id, (w, h) => draw(g, w, h));
  for (const look of P.looks) paint(look.art, (w, h) => { if (antal) portrait(g, w, h, renderer, antal, look); else fill(g, '#808080', 0, 0, w, h); });
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

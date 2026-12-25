import {
  Color, DataUtils, DirectionalLight, HalfFloatType, HemisphereLight, MathUtils, type Object3D, PerspectiveCamera, Scene, WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import { MINERS_PHOTO as P } from '../config';
import { createMiner, disposeModel } from '../world/faces';

export interface Tag { number: number; column: number; row: number; present: boolean }

/** A bilétatábla kampói. Imre, a 317-es, lent van: az ő bilétája hiányzik. */
export function boardTags(): Tag[] {
  const { first, columns, rows, missing } = P.board;
  return Array.from({ length: columns * rows }, (_, i) => ({
    number: first + i, column: i % columns, row: Math.floor(i / columns), present: first + i !== missing,
  }));
}

/** A mutatók szöge fokban, 12-től az óramutató járásával egyezően. */
export function clockHands(): { hour: number; minute: number } {
  const { hour, minute } = P.clock;
  return { hour: ((hour % 12) + minute / 60) * 30, minute: minute * 6 };
}

/** Ismételhető zaj, 0..1. */
const noise = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** A lámpakamra: vakolt fal, faliszekrény a lámpákkal, óra és bilétatábla. A `w`, `h` a kép belső mérete. */
function drawRoom(g: CanvasRenderingContext2D, w: number, h: number): void {
  const wall = g.createLinearGradient(0, 0, w, h);
  wall.addColorStop(0, '#8b8780'); wall.addColorStop(0.5, '#a19d95'); wall.addColorStop(1, '#6d6963');
  g.fillStyle = wall;
  g.fillRect(0, 0, w, h);
  // Olajfestékes lábazat és foltok.
  g.fillStyle = 'rgb(70 67 62 / 0.75)';
  g.fillRect(0, h * 0.62, w, h * 0.38);
  for (let i = 0; i < 60; i++) {
    const x = noise(i) * w, y = noise(i + 100) * h, r = h * (0.04 + 0.12 * noise(i + 200));
    const spot = g.createRadialGradient(x, y, 0, x, y, r);
    spot.addColorStop(0, `rgb(40 37 33 / ${0.12 * noise(i + 300)})`); spot.addColorStop(1, 'rgb(40 37 33 / 0)');
    g.fillStyle = spot;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  // Polc a töltőn álló sisaklámpákkal, bal oldalt.
  const shelf = { x: 0, y: h * 0.1, w: w * 0.3, h: h * 0.62 };
  g.fillStyle = '#3f3c37';
  g.fillRect(shelf.x, shelf.y, shelf.w, shelf.h);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) {
    const x = shelf.x + shelf.w * (0.08 + i * 0.158), y = shelf.y + shelf.h * (0.05 + row * 0.245), s = shelf.w * 0.12;
    g.fillStyle = '#1f1d1a';
    g.fillRect(x, y + s * 0.8, s, s * 0.95);
    g.fillStyle = '#26231f';
    g.beginPath(); g.arc(x + s / 2, y + s * 0.42, s * 0.42, 0, Math.PI * 2); g.fill();
    g.fillStyle = noise(row * 7 + i) > 0.25 ? '#c9c5ba' : '#4d4a44';
    g.beginPath(); g.arc(x + s / 2, y + s * 0.42, s * 0.28, 0, Math.PI * 2); g.fill();
    if (i === 0) { g.fillStyle = '#75716a'; g.fillRect(shelf.x, y + s * 1.8, shelf.w, h * 0.009); }
  }

  // Óra középen.
  const c = { x: w * P.clock.x, y: h * P.clock.y, r: h * P.clock.radius };
  g.fillStyle = '#2b2824';
  g.beginPath(); g.arc(c.x, c.y, c.r * 1.12, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#dedad0';
  g.beginPath(); g.arc(c.x, c.y, c.r, 0, Math.PI * 2); g.fill();
  const hand = (deg: number, from: number, to: number, width: number) => {
    const a = MathUtils.degToRad(deg);
    g.strokeStyle = '#1d1b18';
    g.lineWidth = c.r * width;
    g.beginPath();
    g.moveTo(c.x + Math.sin(a) * c.r * from, c.y - Math.cos(a) * c.r * from);
    g.lineTo(c.x + Math.sin(a) * c.r * to, c.y - Math.cos(a) * c.r * to);
    g.stroke();
  };
  for (let i = 0; i < 12; i++) hand(i * 30, 0.8, 0.94, i % 3 ? 0.04 : 0.08);
  const { hour, minute } = clockHands();
  hand(hour, -0.12, 0.52, 0.1);
  hand(minute, -0.15, 0.78, 0.065);

  // Bilétatábla jobb oldalt.
  const { x, y, width, height, columns, rows } = P.board;
  const b = { x: w * x, y: h * y, w: w * width, h: h * height };
  g.fillStyle = '#4a443b';
  g.fillRect(b.x, b.y, b.w, b.h);
  g.strokeStyle = '#2a2621';
  g.lineWidth = h * 0.008;
  g.strokeRect(b.x, b.y, b.w, b.h);
  g.textAlign = 'center';
  for (const t of boardTags()) {
    const cw = b.w / columns, ch = b.h / rows, tx = b.x + (t.column + 0.5) * cw, ty = b.y + t.row * ch;
    g.fillStyle = '#d8d3c6';
    g.font = `600 ${Math.round(ch * 0.27)}px Arial, sans-serif`;
    g.fillText(String(t.number), tx, ty + ch * 0.32);
    g.fillStyle = '#15130f';
    g.beginPath(); g.arc(tx, ty + ch * 0.43, ch * 0.045, 0, Math.PI * 2); g.fill();
    if (!t.present) continue;
    g.fillStyle = 'rgb(20 18 15 / 0.5)';
    g.beginPath(); g.arc(tx + ch * 0.04, ty + ch * 0.71, ch * 0.22, 0, Math.PI * 2); g.fill();
    g.fillStyle = noise(t.number) > 0.5 ? '#b9b4a6' : '#a7a295';
    g.beginPath(); g.arc(tx, ty + ch * 0.68, ch * 0.22, 0, Math.PI * 2); g.fill();
  }
}

/** A két bányász a háttér elé rajzolva, átlátszó alapon. */
function renderMiners(renderer: WebGLRenderer, dani: Object3D, antal: Object3D): HTMLCanvasElement {
  const { width, height } = P;
  const scene = new Scene(), miners = [createMiner(antal, antal, P.antal), createMiner(dani, antal, P.imre)];
  [P.antal, P.imre].forEach((at, i) => {
    miners[i]!.position.set(at.x, at.y, at.z);
    miners[i]!.rotation.y = MathUtils.degToRad(at.yawDeg);
  });
  const flash = new DirectionalLight(0xffffff, P.flash.intensity);
  flash.position.set(P.flash.x, P.flash.y, P.flash.z);
  scene.add(...miners, flash, new HemisphereLight(0xffffff, 0x777777, P.flash.fill));
  const camera = new PerspectiveCamera(P.camera.verticalFovDeg, width / height, 0.1, 10);
  camera.position.set(0, P.camera.y, P.camera.distance);

  const target = new WebGLRenderTarget(width, height, { type: HalfFloatType, samples: 4 });
  const color = renderer.getClearColor(new Color()), alpha = renderer.getClearAlpha();
  renderer.setClearColor(0, 0);
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, camera);
  const pixels = new Uint16Array(width * height * 4);
  renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
  renderer.setRenderTarget(null);
  renderer.setClearColor(color, alpha);
  target.dispose();
  for (const m of miners) disposeModel(m, m === miners[0] ? antal : dani);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const image = new ImageData(width, height), value = (i: number) => DataUtils.fromHalfFloat(pixels[i]!);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const from = ((height - 1 - y) * width + x) * 4, to = (y * width + x) * 4, a = Math.min(1, value(from + 3));
    if (a === 0) continue;
    for (let k = 0; k < 3; k++) image.data[to + k] = 255 * Math.min(1, Math.max(0, value(from + k) / a)) ** (1 / 2.2);
    image.data[to + 3] = 255 * a;
  }
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return canvas;
}

/** A bányászfotó: fekete-fehér, megsárgult, szemcsés papírkép fehér szegéllyel. A `canvas` a fénykép előlapja. */
export function drawMinersPhoto(canvas: HTMLCanvasElement, renderer: WebGLRenderer, dani: Object3D, antal: Object3D): void {
  const { width: w, height: h, border } = P;
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return;
  // Az elmosás egyszer, a kész képen fut: rajzolás közben minden egyes alakzatot külön mosna el.
  const room = document.createElement('canvas');
  room.width = w;
  room.height = h;
  drawRoom(room.getContext('2d')!, w, h);
  g.filter = `blur(${P.backgroundBlur}px)`;
  g.drawImage(room, 0, 0);
  // Az alakok vakuárnyéka a falon.
  const miners = renderMiners(renderer, dani, antal);
  g.filter = 'brightness(0) blur(14px)';
  g.globalAlpha = 0.45;
  g.drawImage(miners, w * 0.018, h * 0.02);
  g.globalAlpha = 1;
  g.filter = 'none';
  g.drawImage(miners, 0, 0);

  const image = g.getImageData(0, 0, w, h), { data } = image;
  for (let i = 0, n = 0; i < data.length; i += 4, n++) {
    const x = (n % w) / w - 0.5, y = Math.floor(n / w) / h - 0.5;
    let v = (0.35 * data[i]! + 0.5 * data[i + 1]! + 0.15 * data[i + 2]!) / 255;
    v = v * (1 - P.vignette * (x * x + y * y)) + P.grain * (Math.random() - 0.5);
    v = P.black + (P.white - P.black) * Math.min(1, Math.max(0, v));
    data[i] = 255 * v; data[i + 1] = 247 * v; data[i + 2] = 228 * v;
  }
  g.putImageData(image, 0, 0);
  g.strokeStyle = '#ddd6c4';
  g.lineWidth = 2 * border * h;
  g.strokeRect(0, 0, w, h);
}

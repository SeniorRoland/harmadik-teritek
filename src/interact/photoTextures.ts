import { CanvasTexture, type Material, MeshStandardMaterial, SRGBColorSpace, type Texture } from 'three';
import { ART, SMALL_PROPS } from '../config';
import { TEXTS } from '../story/chapter1/texts.hu';
import { TEXTS3 } from '../story/chapter3/texts.hu';
import { handwriting, letterFace } from '../world/LockBox';
import { hearingPage, letterPage } from '../world/papers';
import type { InspectMaterials } from './Inspector';

const PIXELS = 1024;

function paint(size: readonly [number, number, number], draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = PIXELS;
  canvas.height = Math.round((PIXELS * size[1]) / size[0]);
  const g = canvas.getContext('2d');
  if (g) draw(g, canvas.width, canvas.height);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return new MeshStandardMaterial({ map, roughness: 0.7 });
}

/** A napló fedele, felirat nélkül. */
function cover(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#5f3c31'; g.fillRect(0, 0, w, h);
  // Vászonszövés, aztán foltok; a `noise` mindig ugyanaz.
  const noise = (n: number) => { const s = Math.sin(n * 91.7) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < h; i += 5) { g.fillStyle = `rgb(20 8 4 / ${0.1 + noise(i) * 0.14})`; g.fillRect(0, i, w, 2); }
  for (let i = 0; i < w; i += 5) { g.fillStyle = `rgb(190 140 110 / ${noise(i + 0.5) * 0.1})`; g.fillRect(i, 0, 2, h); }
  for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? 'rgb(25 12 6 / 0.045)' : 'rgb(200 160 125 / 0.03)'; g.beginPath(); g.ellipse(noise(i) * w, noise(i + 40) * h, 30 + noise(i + 80) * 150, 20 + noise(i + 120) * 90, i, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = 'rgb(205 165 130 / 0.35)'; g.lineWidth = 16; g.strokeRect(0, 0, w, h);
  g.fillStyle = 'rgb(20 8 4 / 0.35)'; g.fillRect(w * 0.07, 0, 8, h);
}

/** A fénykép két oldala. Az előlapra a betöltéskor a `MinersPhoto` rajzolja a képet; arcmodell nélkül ez a vázlat marad. */
export function createInspectMaterials(): InspectMaterials {
  const rect = (g: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  return {
    letter: paint(SMALL_PROPS.letter, letterPage), hearing: paint(SMALL_PROPS.hearing, hearingPage), paper: new MeshStandardMaterial({ color: 0xd6d0c0, roughness: 0.9 }),
    // Két alak egy lámpakamra előtt, mögöttük óra és bilétatábla.
    photoFront: paint(SMALL_PROPS.photo, (g, w, h) => {
      rect(g, '#d8d2c4', 0, 0, w, h);
      rect(g, '#77736b', w * 0.05, h * 0.07, w * 0.9, h * 0.86);
      g.fillStyle = '#c9c4b8';
      g.beginPath(); g.arc(w * 0.5, h * 0.24, h * 0.09, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 24; i++) rect(g, '#4a4740', w * (0.7 + (i % 6) * 0.035), h * (0.18 + Math.floor(i / 6) * 0.09), w * 0.015, h * 0.05);
      for (const x of [0.33, 0.6]) {
        g.fillStyle = '#2f2d29';
        g.beginPath(); g.arc(w * x, h * 0.42, h * 0.1, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(w * x, h * 0.93, w * 0.13, h * 0.42, 0, Math.PI, 0); g.fill();
      }
    }),
    photoBack: paint(SMALL_PROPS.photo, (g, w, h) => {
      rect(g, '#d9cfb8', 0, 0, w, h);
      g.fillStyle = '#2b3350';
      g.font = `${Math.round(h * 0.13)}px 'Segoe Script', 'Bradley Hand', cursive`;
      // A dátum után új sor kezdődik.
      const lines = (TEXTS['clue.photo.back'] ?? '').split(/(?<=\d\.) (?=\D+$)/);
      lines.forEach((line, i) => g.fillText(line, w * 0.1, h * (0.42 + i * 0.22), w * 0.8));
    }),
    // Üveg nélküli keret; a képet a `paintGirl` teszi bele, amikor a falon lévő elkészült.
    girlFront: paint(SMALL_PROPS.girlPhoto, (g, w, h) => { rect(g, '#8a6a48', 0, 0, w, h); }),
    // A keret hátlapja: kartonlap, rajta papír, két szög tartja.
    girlBack: paint(SMALL_PROPS.girlPhoto, (g, w, h) => {
      rect(g, '#6b4f35', 0, 0, w, h);
      rect(g, '#a58d68', w * 0.07, h * 0.05, w * 0.86, h * 0.9);
      rect(g, '#d3c7a8', w * 0.12, h * 0.3, w * 0.76, h * 0.36);
      for (const x of [0.2, 0.8]) for (const y of [0.1, 0.9]) { g.fillStyle = '#4b4338'; g.beginPath(); g.arc(w * x, h * y, w * 0.014, 0, Math.PI * 2); g.fill(); }
      handwriting(g, TEXTS3['photo.girl']!.split('\n'), w * 0.17, h * 0.45, w * 0.082, w * 0.68);
    }),
    envelopeFront: paint(SMALL_PROPS.envelope, (g) => letterFace(g)),
    // A hátlap: a leragasztott fül háromszöge.
    envelopeBack: paint(SMALL_PROPS.envelope, (g, w, h) => {
      rect(g, '#d3c8b0', 0, 0, w, h);
      g.strokeStyle = 'rgb(95 75 48 / 0.55)'; g.lineWidth = 5; g.lineJoin = 'round';
      for (const [y, tip] of [[h, h * 0.42], [0, h * 0.6]] as const) {
        g.fillStyle = y ? '#cfc3a9' : '#dcd2bb';
        g.beginPath(); g.moveTo(0, y); g.lineTo(w * 0.5, tip); g.lineTo(w, y); g.closePath(); g.fill(); g.stroke();
      }
    }),
    // Vászonkötésű füzet: kopott élek, foltok, és egy üres címke.
    diaryFront: paint(SMALL_PROPS.diary, (g, w, h) => { cover(g, w, h); rect(g, '#c9bb95', w * 0.24, h * 0.2, w * 0.52, h * 0.16); g.strokeStyle = 'rgb(70 40 28 / 0.6)'; g.lineWidth = 5; g.strokeRect(w * 0.26, h * 0.214, w * 0.48, h * 0.132); }),
    diaryBack: paint(SMALL_PROPS.diary, cover),
    diaryPages: paint([0.2, 0.023, 0], (g, w, h) => {
      rect(g, '#d8caa6', 0, 0, w, h);
      for (let y = 0; y < h; y += 4) rect(g, `rgb(110 85 50 / ${0.12 + 0.25 * Math.abs(Math.sin(y * 12.9))})`, 0, y, w, 2);
      for (const y of [0, h * 0.87]) rect(g, '#4a3028', 0, y, w, h * 0.13);
    }),
    edge: new MeshStandardMaterial({ color: 0x5a4d40, roughness: 0.8 }),
  };
}

/** A falon lévő kép kerül a kézbe vett keretbe is. */
export function paintGirl(front: Material, art: Texture): void {
  const { map } = front as MeshStandardMaterial;
  if (!map) return;
  const canvas = map.image as HTMLCanvasElement, g = canvas.getContext('2d')!, [x, y, w, h] = ART.girl, { width: W, height: H } = canvas, m = W * 0.075;
  g.fillStyle = '#8a6a48'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#5d4229'; g.fillRect(m * 0.8, m * 0.8, W - m * 1.6, H - m * 1.6);
  g.fillStyle = '#d8d0bc'; g.fillRect(m, m, W - 2 * m, H - 2 * m);
  g.drawImage(art.image as HTMLCanvasElement, x, y, w, h, m * 1.9, m * 1.9, W - m * 3.8, H - m * 3.8);
  map.needsUpdate = true;
}

import { CanvasTexture, type Material, MeshStandardMaterial, SRGBColorSpace, type Texture } from 'three';
import { ART, SMALL_PROPS } from '../config';
import { TEXTS } from '../story/chapter1/texts.hu';
import { TEXTS3 } from '../story/chapter3/texts.hu';
import { handwriting } from '../world/LockBox';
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

/** A fénykép két oldala. Az előlapra a betöltéskor a `MinersPhoto` rajzolja a képet; arcmodell nélkül ez a vázlat marad. */
export function createInspectMaterials(): InspectMaterials {
  const rect = (g: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  return {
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

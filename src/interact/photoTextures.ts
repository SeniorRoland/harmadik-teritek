import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { SMALL_PROPS } from '../config';
import { TEXTS } from '../story/chapter1/texts.hu';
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

/** Ideiglenes képek. A végleges fénykép az M6-ban, a családi kép az M4-ben készül el a játék jeleneteiből. */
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
    // Megterített asztal, négy terítékkel.
    familyPhoto: paint(SMALL_PROPS.familyPhoto, (g, w, h) => {
      rect(g, '#4a3a2c', 0, 0, w, h);
      rect(g, '#8d8070', w * 0.07, h * 0.09, w * 0.86, h * 0.82);
      g.fillStyle = '#4d5444';
      g.beginPath(); g.moveTo(w * 0.78, h * 0.16); g.lineTo(w * 0.68, h * 0.62); g.lineTo(w * 0.88, h * 0.62); g.fill();
      rect(g, '#5b4a3a', w * 0.16, h * 0.58, w * 0.5, h * 0.22);
      g.fillStyle = '#e2dccd';
      for (const [x, y] of [[0.26, 0.64], [0.54, 0.64], [0.26, 0.74], [0.54, 0.74]] as const) {
        g.beginPath(); g.ellipse(w * x, h * y, w * 0.05, h * 0.025, 0, 0, Math.PI * 2); g.fill();
      }
    }),
    edge: new MeshStandardMaterial({ color: 0x5a4d40, roughness: 0.8 }),
  };
}

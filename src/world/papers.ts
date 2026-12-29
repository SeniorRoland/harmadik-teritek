import { BoxGeometry, CanvasTexture, Group, MathUtils, Mesh, MeshStandardMaterial, SRGBColorSpace, type Texture } from 'three';
import { PAPERS as P, SMALL_PROPS } from '../config';
import { TEXTS3 } from '../story/chapter3/texts.hu';
import type { Box } from './layout';
import { handwriting } from './LockBox';
import { seeded } from './random';
import { RoomMaterials } from './RoomMaterials';

type G = CanvasRenderingContext2D;
type Page = (g: G, w: number, h: number) => void;
const PRINT = 'Georgia, "Times New Roman", serif', PENCIL = '#3f3d3a';

/** Sorokra tördel, és kiírja; a következő sor helyét adja vissza. */
function paragraph(g: G, text: string, x: number, y: number, width: number, line: number): number {
  let row = '';
  for (const word of text.split(' ')) {
    const next = row ? `${row} ${word}` : word;
    if (row && g.measureText(next).width > width) { g.fillText(row, x, y); y += line; row = word; } else row = next;
  }
  g.fillText(row, x, y);
  return y + line;
}

/** Papír: halvány szálak és foltok, két hajtás nyoma. */
function sheet(g: G, w: number, h: number, color: string): void {
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  const rnd = seeded(11);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgb(110 90 60 / ${0.02 + rnd() * 0.03})`; g.fillRect(rnd() * w, rnd() * h, 6 + rnd() * 40, 1 + rnd() * 2); }
  for (const at of [1 / 3, 2 / 3]) { g.fillStyle = 'rgb(70 60 45 / 0.16)'; g.fillRect(0, h * at, w, 3); g.fillStyle = 'rgb(255 255 255 / 0.5)'; g.fillRect(0, h * at + 3, w, 3); }
}

/** Gábor levele, rajta keresztben Papa válasza. */
export const letterPage: Page = (g, w, h) => {
  sheet(g, w, h, '#ded8c8');
  const [hello, body, ...end] = TEXTS3['letter.text']!.split('\n'), size = w * 0.046, x = w * 0.13;
  g.fillStyle = '#23211e';
  g.font = `${size}px ${PRINT}`;
  g.fillText(hello!, x, h * 0.14);
  let y = paragraph(g, body!, x, h * 0.14 + size * 2.6, w * 0.76, size * 1.55) + size * 1.2;
  for (const line of end) { g.fillText(line, x, y); y += size * 1.7; }
  g.save();
  g.translate(w * 0.42, h * 0.86);
  g.rotate(-0.13);
  handwriting(g, [TEXTS3['letter.reply']!], 0, 0, w * 0.19, w * 0.5);
  g.restore();
};

/** A hallásvizsgálat lelete: nyomtatott lap és a két fül görbéje. */
export const hearingPage: Page = (g, w, h) => {
  sheet(g, w, h, '#dcdcd6');
  const [title, name, result] = TEXTS3['hearing.text']!.split('\n'), size = w * 0.05, x = w * 0.1;
  g.fillStyle = '#23211e';
  g.font = `bold ${size}px ${PRINT}`;
  g.fillText(title!, x, h * 0.11, w * 0.8);
  g.fillRect(x, h * 0.13, w * 0.8, 3);
  g.font = `${size}px ${PRINT}`;
  g.fillText(name!, x, h * 0.19, w * 0.8);
  const top = h * 0.25, tall = h * 0.4;
  g.strokeStyle = 'rgb(60 70 80 / 0.4)'; g.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(x, top + (tall * i) / 8); g.lineTo(x + w * 0.8, top + (tall * i) / 8); g.moveTo(x + (w * 0.8 * i) / 8, top); g.lineTo(x + (w * 0.8 * i) / 8, top + tall); g.stroke(); }
  for (const [color, off] of [['#9a2f28', 0], ['#2c4a86', 0.05]] as const) {
    g.strokeStyle = color; g.lineWidth = 6;
    g.beginPath();
    [0.16, 0.15, 0.17, 0.16, 0.2, 0.24, 0.3].forEach((v, i) => { const px = x + (w * 0.8 * (i + 1)) / 8, py = top + tall * (v + off * (i % 2 ? 1 : 0.6)); if (i) g.lineTo(px, py); else g.moveTo(px, py); });
    g.stroke();
  }
  g.fillStyle = '#23211e';
  paragraph(g, result!, x, h * 0.74, w * 0.8, size * 1.6);
};

/** Azok a napok, amikor kopogtak: október 19-től ritkábban, november 2-tól minden éjjel. */
export const knockedOn = (month: number, day: number): boolean =>
  (month === 10 && P.october.includes(day)) || (month === 11 && day >= 2) || (month === 12 && day < 24);

/** Negyedéves falinaptár 2026-ból, Papa ceruzavonásaival. */
export const calendarPage: Page = (g, w, h) => {
  sheet(g, w, h, '#d9d2be');
  const names = [10, 11, 12].map((m) => new Date(2026, m - 1, 1).toLocaleDateString('hu-HU', { month: 'long' }).toUpperCase()), tall = h / 3, cell = w / 7.6, left = w * 0.04;
  names.forEach((name, i) => {
    const month = 10 + i, y0 = tall * i, first = (new Date(2026, month - 1, 1).getDay() + 6) % 7, days = new Date(2026, month, 0).getDate(), row = tall * 0.135;
    g.fillStyle = '#7a241d'; g.fillRect(0, y0, w, tall * 0.14);
    g.fillStyle = '#e8e0cc'; g.textAlign = 'center';
    g.font = `bold ${tall * 0.09}px ${PRINT}`;
    g.fillText(name, w / 2, y0 + tall * 0.105);
    for (let d = 1; d <= days; d++) {
      const at = first + d - 1, column = at % 7, x = left + cell * (column + 0.5), y = y0 + tall * 0.24 + Math.floor(at / 7) * row;
      g.fillStyle = column === 6 ? '#9a2f28' : '#2a2723';
      g.font = `${tall * 0.078}px ${PRINT}`;
      g.fillText(`${d}`, x - cell * 0.14, y);
      g.strokeStyle = PENCIL; g.lineWidth = Math.max(2, w * 0.004);
      if (knockedOn(month, d)) for (let k = 0; k < 3; k++) { const px = x + cell * (0.17 + k * 0.1) + Math.sin(d * 7 + k) * 1.5; g.beginPath(); g.moveTo(px, y - tall * 0.05); g.lineTo(px - 1.5 + Math.sin(d * 3 + k), y + 2); g.stroke(); }
      if (month !== 12 || d !== 24) continue;
      g.beginPath(); g.ellipse(x - cell * 0.14, y - tall * 0.026, cell * 0.3, tall * 0.058, -0.1, 0, Math.PI * 2); g.stroke();
      g.textAlign = 'left';
      handwriting(g, [TEXTS3['calendar.today']!], left + cell * 4.3, y0 + tall * 0.93, tall * 0.2, cell * 2.9);
      g.textAlign = 'center';
    }
  });
  g.textAlign = 'left';
};

export function pageTexture(size: readonly [number, number, number], pixels: number, draw: Page): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = pixels;
  canvas.height = Math.round((pixels * size[1]) / size[0]);
  const g = canvas.getContext('2d');
  if (g) draw(g, canvas.width, canvas.height);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export type PaperId = 'letter' | 'hearing' | 'calendar';
/** A célfelületük a házban. */
export function paperBoxes(): { thing: PaperId; box: Box }[] {
  const flat = (id: 'letter' | 'hearing') => { const { x, y, z, yaw } = P[id], [w, h] = SMALL_PROPS[id], a = MathUtils.degToRad(yaw), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), dx = (w * c + h * s) / 2, dz = (w * s + h * c) / 2; return { x0: x - dx, x1: x + dx, y0: y, y1: y + 0.01, z0: z - dz, z1: z + dz }; };
  const { x, y, z } = P.calendar, [w, h] = SMALL_PROPS.calendar;
  return [{ thing: 'letter', box: flat('letter') }, { thing: 'hearing', box: flat('hearing') }, { thing: 'calendar', box: { x0: x, x1: x + 0.02, y0: y - h / 2, y1: y + h / 2, z0: z - w / 2, z1: z + w / 2 } }];
}

/** Papa papírjai a földszinten. A naptár mindig a falon lóg; a két lap csak a 3. fejezetben kerül elő, a holmik alól. */
export class Papers {
  readonly object = new Group();
  private readonly materials = new RoomMaterials();
  private readonly meshes: Readonly<Record<PaperId, Mesh<BoxGeometry, MeshStandardMaterial>>>;
  private out = false;

  constructor() {
    this.object.name = 'papers';
    const add = (id: PaperId, room: string): Mesh<BoxGeometry, MeshStandardMaterial> => {
      const size = SMALL_PROPS[id], { x, y, z, yaw } = P[id], flat = id !== 'calendar';
      const material = new MeshStandardMaterial({ roughness: 0.9 }), geometry = new BoxGeometry(...size);
      // Fekve az eleje felfelé néz, a teteje a −Z felé.
      if (flat) geometry.rotateX(-Math.PI / 2);
      const mesh = new Mesh(geometry, material);
      mesh.name = id;
      mesh.position.set(x + (flat ? 0 : size[2] / 2), y, z);
      mesh.rotation.y = MathUtils.degToRad(yaw);
      mesh.receiveShadow = true;
      this.materials.track(room, material);
      this.object.add(mesh);
      return mesh;
    };
    this.meshes = { letter: add('letter', 'living'), hearing: add('hearing', 'bedroom'), calendar: add('calendar', 'kitchen') };
    this.sync(undefined);
  }

  /** Megrajzolja a lapokat; az első kirajzolás előtt hívd. */
  draw(): void {
    for (const [id, page] of [['letter', letterPage], ['hearing', hearingPage], ['calendar', calendarPage]] as const) this.meshes[id].material.map = pageTexture(SMALL_PROPS[id], P.pixels[id], page);
  }

  setEnvironment(room: string, map: Texture): void { this.materials.setEnvironment(room, map); }

  /** Elő vannak-e véve a lapok: csak a 3. fejezetben. */
  show(on: boolean): void { this.out = on; this.sync(undefined); }

  /** Ami Dani kezében van, az nincs a helyén. */
  sync(held: string | undefined): void { for (const id of ['letter', 'hearing'] as const) this.meshes[id].visible = this.out && held !== id; }
}

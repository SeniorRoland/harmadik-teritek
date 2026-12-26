import { BoxGeometry, CanvasTexture, Group, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { FOOTPRINTS as F, GROUND, MEASURE as M } from '../config';
import { createPrintMaterial, PrintMesh } from '../world/Footprints';
import type { PrintMeasure } from './PrintMeasure';

/** Fehér, milliméteres beosztású léc. A nullája a bal szélén van. */
function drawScale(): CanvasTexture {
  const [length, width] = M.ruler.size, cm = M.ruler.pixelsPerCm, canvas = document.createElement('canvas');
  canvas.width = length * 100 * cm;
  canvas.height = width * 100 * cm;
  const g = canvas.getContext('2d')!, h = canvas.height;
  g.fillStyle = `#${M.ruler.color.toString(16)}`;
  g.fillRect(0, 0, canvas.width, h);
  g.fillStyle = M.ruler.ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let mm = 0; mm <= length * 1000; mm++) {
    const whole = mm % 10 === 0, half = mm % 5 === 0;
    g.fillRect((mm * cm) / 10 - (whole ? 1.5 : 1), 0, whole ? 3 : 2, h * (whole ? 0.42 : half ? 0.32 : 0.2));
    if (whole && mm > 0 && mm < length * 1000) {
      const { small, large } = M.ruler.digits;
      g.font = `600 ${cm * (mm % 100 === 0 ? large : small)}px system-ui, sans-serif`;
      g.fillText(String(mm / 10), (mm * cm) / 10, h * 0.71);
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** A mérőléc a nyom mellett, és az összevetésnél a másik csizmanyom a túloldalán. */
export class Ruler {
  readonly object = new Group();
  private readonly material = new MeshStandardMaterial({ roughness: 0.55, emissive: M.ruler.glow, emissiveIntensity: M.ruler.glowLevel });
  private readonly bar = new Mesh(new BoxGeometry(...([M.ruler.size[0], M.ruler.size[2], M.ruler.size[1]] as const)), this.material);
  private readonly ghostMaterial = createPrintMaterial('marci');
  private readonly ghost = new PrintMesh(1, F.soles.marci.size, this.ghostMaterial);
  private readonly spot = { x: 0, z: 0, yaw: 0, side: -1 as const };

  constructor() {
    this.object.name = 'ruler';
    this.object.visible = false;
    this.bar.receiveShadow = true;
    this.object.add(this.bar, this.ghost.object);
  }

  /** A `source`: a csizmanyomok anyaga, a betöltött mintával és a kinti fénnyel. */
  update(measure: PrintMeasure, source: MeshStandardMaterial): void {
    const { print, active } = measure;
    this.object.visible = active;
    if (!active || !print) return;
    if (!this.material.map) { this.material.map = this.material.emissiveMap = drawScale(); this.material.needsUpdate = true; }
    const { ghostMaterial: g, bar, spot } = this, { yaw } = measure.pose;
    if (g.map !== source.map) { g.map = source.map; g.normalMap = source.normalMap; g.color.copy(source.color); g.needsUpdate = true; }
    for (const m of [g, this.material]) if (m.envMap !== source.envMap) { m.envMap = source.envMap; m.envMapIntensity = source.envMapIntensity; m.needsUpdate = true; }
    // A képen jobbra az orr, fölfelé a nyom bal oldala.
    const ax = Math.cos(yaw), az = -Math.sin(yaw), ux = -Math.sin(yaw), uz = -Math.cos(yaw);
    const length = F.soles[measure.kind === 'own' ? 'dani' : 'marci'].size[0], along = (M.ruler.size[0] - length) / 2 + measure.offset;
    bar.position.set(print.x + ax * along - ux * M.ruler.beside, GROUND.level + M.ruler.size[2] / 2 + F.lift, print.z + az * along - uz * M.ruler.beside);
    bar.rotation.y = yaw;
    this.ghost.object.visible = measure.ghost > 0;
    g.opacity = F.opacity * measure.ghost;
    spot.x = print.x + ux * M.ghost;
    spot.z = print.z + uz * M.ghost;
    spot.yaw = print.yaw;
    this.ghost.set(0, spot);
  }

  dispose(): void {
    this.bar.geometry.dispose();
    this.material.map?.dispose();
    this.material.dispose();
    this.ghost.object.geometry.dispose();
    this.ghost.object.dispose();
    this.ghostMaterial.dispose();
  }
}

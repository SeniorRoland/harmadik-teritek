import { CanvasTexture, Color, MathUtils, Mesh, MeshBasicMaterial, type MeshStandardMaterial, PlaneGeometry, type Texture, Vector3 } from 'three';
import { CHARACTER as C, LIGHTS, PROBES } from '../../config';
import { type BulbSlot, copyBulb, createBulbSlot, litByBulbAt } from '../bulbs';
import { OUTSIDE, roomAt } from '../rooms';

export type Probes = ReadonlyMap<string, { on: Texture; off: Texture }>;

/** Annak a helyiségnek a fénye egy mozgó alakon, amelyikben áll. A küszöb előtt még az előszoba izzója világítja. */
export class RoomLight {
  private readonly bulb: BulbSlot = createBulbSlot();
  private level = 0;
  /** Mennyire látszik a környezet fényében, 0..1. */
  dim = 1;
  /** Közeli kis fény (műszerfal), szobától függetlenül. */
  readonly glow = { at: new Vector3(), color: new Color(0), level: 0 };

  constructor(private readonly materials: readonly MeshStandardMaterial[]) {
    for (const m of materials) litByBulbAt(m, this.bulb);
  }

  update(dt: number, x: number, y: number, z: number, probes: Probes, lit: ReadonlySet<string>): void {
    const room = roomAt(x, z, y), at = probes.get(room);
    if (at) {
      const map = lit.has(room) ? at.on : at.off, intensity = room === OUTSIDE ? C.outsideLight * this.dim : room === LIGHTS.lamp.room ? PROBES.propIntensity : PROBES.ceilingLampIntensity;
      for (const m of this.materials) {
        m.envMapIntensity = m.envMap ? MathUtils.damp(m.envMapIntensity, intensity, C.lightRate, dt) : intensity;
        if (m.envMap === map) continue;
        if (!m.envMap) m.needsUpdate = true;
        m.envMap = map;
      }
    }
    this.level = MathUtils.damp(this.level, room === OUTSIDE ? C.doorstepLight * this.dim : 1, C.lightRate, dt);
    copyBulb(this.bulb, room === OUTSIDE ? 'hall' : room, this.level);
    if (this.glow.level === 0) return;
    this.bulb.position.value[1]!.copy(this.glow.at);
    this.bulb.color.value[1]!.copy(this.glow.color).multiplyScalar(this.glow.level);
  }
}

/** Puha sötét folt a láb alá: a mennyezeti izzóknak nincs valódi árnyéka. */
export function createSoftShadow(): Mesh<PlaneGeometry, MeshBasicMaterial> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!, g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [stop, alpha] of [[0, 1], [0.35, 0.72], [0.7, 0.2], [1, 0]] as const) g.addColorStop(stop, `rgba(0,0,0,${alpha * C.shadow.strength})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const mesh = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  mesh.scale.set(C.shadow.size, 1, C.shadow.size);
  return mesh;
}

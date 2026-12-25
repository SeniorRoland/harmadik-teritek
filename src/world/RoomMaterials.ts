import { type Material, MeshStandardMaterial, type Texture } from 'three';
import { LIGHTS, PROBES } from '../config';
import { litByBulb } from './bulbs';
import { OUTSIDE } from './rooms';

/** Helyiségenként a benne látszó tárgyak anyagai, mert minden szobának más a tükröződése. */
export class RoomMaterials {
  /** `bulbs`: a mennyezeti izzó közvetlen fényét is kapják. A lámpák maguk nem. */
  constructor(private readonly bulbs = true) {}

  private readonly rooms = new Map<string, Map<Material, Material>>();

  /** Csak ebben a helyiségben használt, saját anyagok. */
  track(room: string, ...materials: Material[]): void {
    const known = this.room(room);
    for (const m of materials) { known.set(m, m); this.light(m, room); }
  }

  /** Közös anyag másolata az adott helyiséghez. */
  copy<T extends Material>(room: string, source: T): T {
    const known = this.room(room);
    let own = known.get(source);
    if (!own) { known.set(source, own = source.clone()); own.userData = { ...source.userData, bulb: undefined }; this.light(own, room); }
    return own as T;
  }

  setEnvironment(room: string, map: Texture): void {
    for (const m of this.room(room).values()) {
      if (!(m instanceof MeshStandardMaterial)) continue;
      // Csak az első kép kér új árnyalóprogramot, a lámpa kapcsolása nem.
      if (!m.envMap) m.needsUpdate = true;
      m.envMap = map;
      m.envMapIntensity = room === OUTSIDE ? 1 : room === LIGHTS.lamp.room ? PROBES.propIntensity : PROBES.ceilingLampIntensity;
    }
  }

  private light(m: Material, room: string): void { if (this.bulbs && m instanceof MeshStandardMaterial) litByBulb(m, room); }

  private room(id: string): Map<Material, Material> {
    let known = this.rooms.get(id);
    if (!known) this.rooms.set(id, known = new Map());
    return known;
  }
}

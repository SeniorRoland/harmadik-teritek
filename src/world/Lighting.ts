import { AmbientLight, Color, DirectionalLight, Fog, Group, HemisphereLight, type Light, type Scene } from 'three';
import { LIGHTS, YARD } from '../config';

export const NIGHT = 0x0a101c;

/** Éjszakai háttér és köd. A pótfény addig él, amíg a fénytérkép meg nem érkezik (SPEC 9.1). */
export class Lighting {
  private readonly fallback = new Group();

  constructor(private readonly scene: Scene) {
    scene.background = new Color(NIGHT);
    scene.fog = new Fog(NIGHT, YARD.fogNear, YARD.fogFar);
    const { moon, fallback } = LIGHTS;
    const sun = new DirectionalLight(moon.color, fallback / 2);
    sun.position.set(moon.x, moon.y, moon.z);
    this.fallback.add(new HemisphereLight(0x8fa6c8, 0x3a3230, fallback), new AmbientLight(0xffffff, 0.12), sun);
    scene.add(this.fallback);
  }

  /** A fénytérkép átveszi a pótfény helyét. */
  useBaked(): void {
    for (const l of this.fallback.children) (l as Light).dispose();
    this.scene.remove(this.fallback);
  }
}

import { AmbientLight, Color, DirectionalLight, Fog, Group, HemisphereLight, type Light, type Scene } from 'three';
import { ATTIC, FOG, LIGHTS } from '../config';
import '../render/atmosphere';

/** Éjszakai háttér és köd. A pótfény addig él, amíg a fénytérkép meg nem érkezik (SPEC 9.1). */
export class Lighting {
  /** A `far` az idő: ettől kavarog bent a füst (render/atmosphere.ts). */
  private readonly air = new Fog(FOG.color, FOG.density, 0);
  private readonly sky = new Color(FOG.color);
  private readonly fallback = new Group();

  constructor(private readonly scene: Scene) {
    scene.background = this.sky;
    scene.fog = this.air;
    const { moon, fallback } = LIGHTS;
    const sun = new DirectionalLight(moon.color, fallback / 2);
    sun.position.set(moon.x, moon.y, moon.z);
    this.fallback.add(new HemisphereLight(0x8fa6c8, 0x3a3230, fallback), new AmbientLight(0xffffff, 0.12), sun);
    scene.add(this.fallback);
  }

  update(dt: number): void { this.air.far += dt; }

  /** A padláson sötét, tiszta levegő van a téli köd helyett. */
  setAttic(on: boolean): void {
    const { air, sky } = this, color = on ? ATTIC.air.color : FOG.color;
    air.near = on ? ATTIC.air.density : FOG.density;
    air.color.set(color);
    sky.set(color);
  }

  /** A fénytérkép átveszi a pótfény helyét. */
  useBaked(): void {
    for (const l of this.fallback.children) (l as Light).dispose();
    this.scene.remove(this.fallback);
  }
}

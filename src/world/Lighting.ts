import { AmbientLight, Color, DirectionalLight, Fog, Group, HemisphereLight, type Light, MathUtils, type Scene, type Vector3Like } from 'three';
import { ATTIC, CELLAR, FOG, LIGHTS } from '../config';
import { below } from './cellarPlan';
import { atMine } from './mine/plan';
import '../render/atmosphere';

const WINTER = new Color(FOG.color), INDOOR = new Color(ATTIC.air.color), DEEP = new Color(CELLAR.air.color);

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

  /** A padláson sötét, tiszta, a pincében sötét, nedves levegő van a téli köd helyett. A szem helye szerint; mászás és lépcsőzés közben fokozatosan vált át. */
  setPlace({ x, y, z }: Vector3Like): void {
    const { air, sky } = this, deep = below(x, z, y), own = deep ? CELLAR.air : ATTIC.air, [from, to] = own.between, t = MathUtils.clamp((y - from) / (to - from), 0, 1), k = t * t * (3 - 2 * t);
    if (atMine(x)) { air.near = FOG.density; sky.copy(air.color.copy(WINTER)); return; }
    air.near = MathUtils.lerp(FOG.density, own.density, k);
    air.color.lerpColors(WINTER, deep ? DEEP : INDOOR, k);
    sky.copy(air.color);
  }

  /** A fénytérkép átveszi a pótfény helyét. */
  useBaked(): void {
    for (const l of this.fallback.children) (l as Light).dispose();
    this.scene.remove(this.fallback);
  }
}

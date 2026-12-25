import { Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, SpotLight, MathUtils } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HOUSE, LIGHTS } from '../config';

const { lamp, shade, smallShade, bulbRadius } = LIGHTS;
const ALL = [{ ...lamp, shade }, ...LIGHTS.static.map((l) => ({ ...l, shade: smallShade }))];
/** Azok a helyiségek, amelyekben lámpa van. */
export const LAMP_ROOMS: readonly string[] = ALL.map((l) => l.room);

/**
 * A lámpák. Az étkezőé árnyékot vető, valós idejű fény, a többi szoba fénye a fénytérképen van,
 * azt a `LightmapMixer` kapcsolja. Itt az izzó és az ernyő izzása követi a kapcsolót.
 */
export class Lamps {
  readonly object = new Group();
  readonly light: SpotLight;
  private readonly glows: { room: string; shade: MeshStandardMaterial; bulb: MeshBasicMaterial }[] = [];
  private readonly litBulb = new Color(lamp.color).multiplyScalar(LIGHTS.bulbGlow);

  constructor() {
    this.object.name = 'lamps';
    for (const { room, x, y, z, shade: s } of ALL) {
      const shadeMaterial = new MeshStandardMaterial({ color: 0x8a6a45, emissive: 0xff9a45, roughness: 0.8, side: DoubleSide });
      const bulb = new MeshBasicMaterial();
      this.object.add(
        new Mesh(new CylinderGeometry(s.radius * 0.28, s.radius, s.height, 28, 1, true).translate(x, y + s.height * 0.35, z), shadeMaterial),
        new Mesh(new SphereGeometry(bulbRadius, 12, 8).translate(x, y, z), bulb),
      );
      this.glows.push({ room, shade: shadeMaterial, bulb });
    }
    this.object.add(new Mesh(
      mergeGeometries(ALL.map(({ x, y, z }) => new CylinderGeometry(0.006, 0.006, HOUSE.ceiling - y, 6).translate(x, (HOUSE.ceiling + y) / 2, z))),
      new MeshStandardMaterial({ color: 0x15110e, roughness: 0.9 }),
    ));
    const light = new SpotLight(lamp.color, lamp.intensity, lamp.distance, MathUtils.degToRad(lamp.angleDeg), lamp.penumbra);
    light.position.set(lamp.x, lamp.y, lamp.z);
    light.target.position.set(lamp.x, 0, lamp.z);
    light.castShadow = true;
    light.shadow.bias = -0.0006;
    light.shadow.normalBias = 0.02;
    light.shadow.camera.near = 0.1;
    this.light = light;
    this.object.add(light, light.target);
  }

  /** A felsorolt helyiségek lámpája ég. A fény nem tűnik el, csak nullára csökken, így nem kell új árnyalóprogram. */
  show(lit: ReadonlySet<string>): void {
    this.light.intensity = lit.has(lamp.room) ? lamp.intensity : 0;
    for (const { room, shade: s, bulb } of this.glows) {
      s.emissiveIntensity = lit.has(room) ? LIGHTS.shadeGlow : 0;
      if (lit.has(room)) bulb.color.copy(this.litBulb); else bulb.color.set(LIGHTS.darkBulb);
    }
  }
}

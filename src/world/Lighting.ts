import { AmbientLight, Color, DirectionalLight, Fog, HemisphereLight, PointLight, type Scene } from 'three';
import { HOUSE, PLACEMENTS, YARD } from '../config';
import { QUALITY } from '../render/quality';

const NIGHT = 0x070b14;

/** Ideiglenes fények a szürke házhoz (SPEC 9.1: M1–M3 alatt lightmap nélkül). A véglegesek az M5-ben jönnek. */
export function createLighting(scene: Scene): void {
  scene.background = new Color(NIGHT);
  scene.fog = new Fog(NIGHT, YARD.fogNear, YARD.fogFar);
  scene.add(new HemisphereLight(0x8fa6c8, 0x3a3230, 0.7), new AmbientLight(0xffffff, 0.12));

  const moon = new DirectionalLight(0x9db8e8, 0.35);
  moon.position.set(14, 12, 20);
  scene.add(moon);

  const fire = new PointLight(0xffa050, 14, 9);
  const f = PLACEMENTS.fireplace;
  fire.position.set(f.x + HOUSE.outerWall, 0.7, f.z);
  fire.castShadow = true;
  fire.shadow.mapSize.setScalar(QUALITY.low.shadowMapSize);
  fire.shadow.bias = -0.002;
  scene.add(fire);
}

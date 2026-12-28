import { BackSide, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, SphereGeometry, type Texture, Vector3, type WebGLRenderer } from 'three';
import { ATTIC, LIGHTS, PROBES, ROOMS } from '../config';
import { LOFT, OUTSIDE } from '../world/rooms';
import type { World } from '../world/World';

/** Holdas éjszakai égbolt a kinti tükröződéshez. */
function nightSky(): Scene {
  const scene = new Scene();
  const dome = new SphereGeometry(20, 24, 16), p = dome.getAttribute('position');
  const sky = new Color(LIGHTS.sky.color), ground = new Color(PROBES.snowGlow), c = new Color();
  const colors: number[] = [];
  for (let i = 0; i < p.count; i++) c.copy(p.getY(i) > 0 ? sky : ground).multiplyScalar(LIGHTS.sky.intensity).toArray(colors, i * 3);
  dome.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const { moon } = LIGHTS;
  const disc = new Mesh(new SphereGeometry(PROBES.moonRadius, 16, 12), new MeshBasicMaterial({ color: new Color(moon.color).multiplyScalar(PROBES.moonGlow) }));
  disc.position.set(moon.x, moon.y, moon.z).setLength(18);
  scene.add(new Mesh(dome, new MeshBasicMaterial({ vertexColors: true, side: BackSide })), disc);
  return scene;
}

/**
 * Helyiségenként két tükröződés, égő és sötét lámpával, a kész, megvilágított jelenetből, kint pedig az éjszakai égről.
 * Letöltött HDRI helyett készül, így a tárgyak pontosan a saját szobájuk fényét kapják.
 */
export function captureProbes(renderer: WebGLRenderer, scene: Scene, world: World, light: (lit: ReadonlySet<string>) => void): void {
  const pmrem = new PMREMGenerator(renderer);
  const position = new Vector3();
  const rooms = ROOMS.filter((r) => r.accessible);
  const capture = (lit: ReadonlySet<string>): Texture[] => {
    light(lit);
    return rooms.map((r) => {
      position.set((r.x0 + r.x1) / 2, PROBES.height, (r.z0 + r.z1) / 2);
      return pmrem.fromScene(scene, PROBES.blur, 0.1, 40, { position, size: PROBES.size }).texture;
    });
  };
  const off = capture(new Set()), on = capture(new Set(rooms.map((r) => r.id)));
  const maps = new Map(rooms.map((r, i) => [r.id, { on: on[i]!, off: off[i]! }]));
  const night = nightSky();
  const sky = pmrem.fromScene(night, PROBES.blur, 0.1, 40, { size: PROBES.size }).texture;
  maps.set(OUTSIDE, { on: sky, off: sky });
  // A padlásé a 3. fejezet elején készül el; addig ez tartja a helyét, hogy az árnyaló már végleges legyen.
  maps.set(LOFT, { on: sky, off: sky });
  night.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshBasicMaterial).dispose(); } });
  pmrem.dispose();
  // Csak a felvételek után, hogy egyik szoba tükröződése se kerüljön a másikéba.
  world.probes = maps;
}

/** A padlás tükröződése a saját, megvilágított teréből. */
export function captureAttic(renderer: WebGLRenderer, scene: Scene, world: World): void {
  const pmrem = new PMREMGenerator(renderer), { x, probe } = ATTIC;
  world.showAttic(true);
  const map = pmrem.fromScene(scene, PROBES.blur, 0.1, 40, { position: new Vector3(x + probe.x, probe.y, probe.z), size: PROBES.size }).texture;
  world.showAttic(false);
  pmrem.dispose();
  world.probes = new Map(world.probes).set(LOFT, { on: map, off: map });
  world.setEnvironment(LOFT, map);
}

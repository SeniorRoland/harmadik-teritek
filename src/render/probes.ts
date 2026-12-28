import { BackSide, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, SphereGeometry, type Texture, Vector3, type WebGLRenderer } from 'three';
import { ATTIC, CELLAR, LIGHTS, PROBES, ROOMS, TUNNEL } from '../config';
import { CELLAR_ROOM, LOFT, OUTSIDE, TUNNEL_ROOM } from '../world/rooms';
import { tunnelAt, tunnelFloor } from '../world/cellarPlan';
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
  for (const room of [LOFT, CELLAR_ROOM, TUNNEL_ROOM]) maps.set(room, { on: sky, off: sky });
  night.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshBasicMaterial).dispose(); } });
  pmrem.dispose();
  // Csak a felvételek után, hogy egyik szoba tükröződése se kerüljön a másikéba.
  world.probes = maps;
}

/** A padlás, a pince és a táró tükröződése a saját, megvilágított terükből. */
export function captureLevels(renderer: WebGLRenderer, scene: Scene, world: World): void {
  const pmrem = new PMREMGenerator(renderer), { rise, probe } = ATTIC;
  world.showLevels(false, true);
  const map = pmrem.fromScene(scene, PROBES.blur, 0.1, 40, { position: new Vector3(probe.x, rise + probe.y, probe.z), size: PROBES.size }).texture;
  world.showLevels(false, false, false, true, true);
  const { probe: { x, y, z } } = CELLAR, deep = tunnelAt(TUNNEL.length / 2), at = (px: number, py: number, pz: number) => pmrem.fromScene(scene, PROBES.blur, 0.1, 40, { position: new Vector3(px, py, pz), size: PROBES.size }).texture;
  const cellar = at(x, y, z), tunnel = at(deep.x, tunnelFloor(TUNNEL.length / 2) + 1.2, deep.z);
  pmrem.dispose();
  const maps = new Map(world.probes);
  for (const [room, m] of [[LOFT, map], [CELLAR_ROOM, cellar], [TUNNEL_ROOM, tunnel]] as const) { maps.set(room, { on: m, off: m }); world.setEnvironment(room, m); }
  world.probes = maps;
}

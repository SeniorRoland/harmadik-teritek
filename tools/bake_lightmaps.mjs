// A ház és az udvar beégetett fénye Blenderrel, fej nélkül.
// Használat: node tools/bake_lightmaps.mjs [mintaszám [réteg...]]   pl. 256 kitchen hall: csak ezek a rétegek; 256 attic, 256 cellar, 256 mine: csak a padlás, a pince, illetve a bányaüzem
// A Blender helye a BLENDER környezeti változóval adható meg.
// Akkor kell újra futtatni, ha változik az alaprajz, a bútorok helye vagy a config LIGHTS része.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';

const BLENDER = process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe';
const samples = process.argv[2] ?? '256';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', optimizeDeps: { noDiscovery: true }, cacheDir: join(tmpdir(), 'harmadik-bake-vite'), logLevel: 'error' });
const load = (file) => vite.ssrLoadModule(file);
const { ATTIC, CELLAR, DOOR, DOORS, GROUND, HOUSE, LIGHTMAP, LIGHTS, MINE, YARD } = await load('/src/config.ts');
const { createShell } = await load('/src/world/Shell.ts');
const { Surfaces } = await load('/src/world/surfaces.ts');
const { yardLayout } = await load('/src/world/layout.ts');
const { bakeOccluders } = await load('/src/world/Furniture.ts');
const { lampShades } = await load('/src/world/Lamps.ts');
const { groundUv, pickets } = await load('/src/world/Yard.ts');
const { YARD_BUCKETS, yardObjects } = await load('/src/world/yardObjects.ts');
const { roofParts } = await load('/src/world/Exterior.ts');

const attribute = (g, name) => Array.from(g.getAttribute(name).array);
/** Átlagos visszaverő szín, lineáris RGB: ettől lesz meleg a visszavert fény. */
const ALBEDO = { walls: [0.5, 0.42, 0.3], floor: [0.09, 0.045, 0.02], tiles: [0.14, 0.075, 0.05], wallTiles: [0.6, 0.54, 0.42] };
const shell = createShell(new Surfaces()).meshes.map((m) => ({
  position: attribute(m.geometry, 'position'), uv: attribute(m.geometry, 'uv1'), index: Array.from(m.geometry.index.array),
  color: ALBEDO[m.name.split(':')[1]],
}));

const yard = yardLayout(), b = YARD.bounds, m = LIGHTMAP.groundMargin;
const ground = { position: [], uv: [], index: [], color: [0.62, 0.68, 0.78] };
for (const g of yard.ground) {
  const x0 = Math.max(g.x0, b.x0 - m), x1 = Math.min(g.x1, b.x1 + m), z0 = Math.max(g.z0, b.z0 - m), z1 = Math.min(g.z1, b.z1 + m);
  const first = ground.position.length / 3;
  for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]) { ground.position.push(x, GROUND.level, z); ground.uv.push(...groundUv(x, z)); }
  ground.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
}

// A padlás a sütéshez külön, a háztól távol áll, hogy a tető ne takarja el az ablakát; a gerendák és a holmik árnyékot vetnek.
const APART = 200;
const { Attic } = await load('/src/world/Attic.ts');
const attic = { shell: [], meshes: [] };
const loft = new Attic(new Surfaces()).object;
loft.position.set(APART, 0, 0);
loft.updateMatrixWorld(true);
loft.traverse((o) => {
  if (!o.isMesh || /sky|opening|tag|label/.test(o.name)) return;
  const g = o.geometry.clone().applyMatrix4(o.matrixWorld), index = g.index ? Array.from(g.index.array) : null;
  if (g.getAttribute('uv1')) attic.shell.push({ position: attribute(g, 'position'), uv: attribute(g, 'uv1'), index, color: [0.11, 0.075, 0.05] });
  else attic.meshes.push({ position: attribute(g, 'position'), index });
});

// A pince ugyanígy, a másik oldalon. A kamrából a nyitott ajtón át süt le a fény, ezért a felső vége nyitott.
const { Cellar } = await load('/src/world/Cellar.ts');
const cellar = { shell: [], meshes: [] };
const deep = new Cellar(new Surfaces()).object;
deep.position.set(-APART, 0, 0);
deep.updateMatrixWorld(true);
deep.traverse((o) => {
  if (!o.isMesh) return;
  const g = o.geometry.clone().applyMatrix4(o.matrixWorld), index = g.index ? Array.from(g.index.array) : null;
  if (g.getAttribute('uv1')) cellar.shell.push({ position: attribute(g, 'position'), uv: attribute(g, 'uv1'), index, color: [0.2, 0.13, 0.1] });
  else cellar.meshes.push({ position: attribute(g, 'position'), index });
});

// A bányaüzem is külön áll. A neoncső, a kályha és az ég az alaprétegé, az udvari lámpa külön réteg, hogy ki lehessen kapcsolni.
const { Mine } = await load('/src/world/mine/Mine.ts');
const mine = { shell: [], meshes: [] };
const works = new Mine(new Surfaces()).object, SNOW = [0.62, 0.68, 0.78];
const MINE_ALBEDO = { brick: [0.2, 0.09, 0.06], plaster: [0.42, 0.42, 0.36], concrete: [0.25, 0.24, 0.22], steel: [0.2, 0.24, 0.23], panel: [0.35, 0.27, 0.17], snow: SNOW, ground: SNOW };
works.position.set(0, 0, 2 * APART);
works.updateMatrixWorld(true);
works.traverse((o) => {
  if (!o.isMesh || o.isInstancedMesh || /glass|track|lampBulb|neon|ember/.test(o.name)) return;
  const g = o.geometry.clone().applyMatrix4(o.matrixWorld), index = g.index ? Array.from(g.index.array) : null;
  if (g.getAttribute('uv1')) mine.shell.push({ position: attribute(g, 'position'), uv: attribute(g, 'uv1'), index, color: MINE_ALBEDO[o.name.split(':')[1]] });
  else mine.meshes.push({ position: attribute(g, 'position'), index });
});
const far = (l) => ({ ...l, z: l.z + 2 * APART }), { neon, stove, lamp: mast } = MINE;
const mineLights = {
  base: [...[-0.4, 0, 0.4].map((d) => far({ ...neon, x: neon.x + d * neon.length, y: 2.2, intensity: neon.intensity / 3, size: 0.12 })), far({ ...stove, x: stove.x - 0.35, size: 0.1 })],
  lamp: [far({ ...mast, y: GROUND.level + mast.height, z: mast.z + mast.arm, size: 0.12 })],
};

// A padlásfeljáró csukva van: a mennyezet nyílását a lapja takarja.
const boxes = [...bakeOccluders(), { ...ATTIC.hatch, y0: HOUSE.ceiling, y1: ATTIC.rise }];
for (const d of DOORS) if (d.state !== 'ajar') {
  const [hx, hz] = d.wall === 'x' ? [d.width / 2, DOOR.thickness / 2] : [DOOR.thickness / 2, d.width / 2];
  const off = (d.inset ?? 0) * d.swing, x = d.wall === 'x' ? d.x : d.x + off, z = d.wall === 'x' ? d.z + off : d.z;
  boxes.push({ x0: x - hx, x1: x + hx, y0: 0, y1: d.height, z0: z - hz, z1: z + hz });
}
const { boxesGeometry } = await load('/src/world/boxes.ts');
const { gables, shell: roof, chimney } = roofParts();
// A hókupacok a talajba simulnak: árnyékvetőként fekete gyűrűt hagynának maguk körül.
const objects = yardObjects();
const mesh = (g) => ({ position: attribute(g, 'position'), index: g.index ? Array.from(g.index.array) : null });

const dir = mkdtempSync(join(tmpdir(), 'harmadik-bake-'));
const input = join(dir, 'scene.json');
const { fire, lamp, moon, sky, tree, static: bulbs } = LIGHTS;
const { x: fx, z: fz } = (await load('/src/world/Fire.ts')).firePosition();
writeFileSync(input, JSON.stringify({
  samples: Number(samples), size: LIGHTMAP.size, range: LIGHTMAP.range, shell, ground,
  boxes: [...boxes, chimney, yard.plinth, yard.step], meshes: [mesh(gables), mesh(roof), mesh(boxesGeometry(yard.fence.flatMap(pickets))), ...YARD_BUCKETS.filter((id) => id !== 'snow').map((id) => mesh(objects.merged(id)))],
  shades: mesh(lampShades()), only: process.argv.slice(3),
  // A valós idejű fényeknek csak a visszavert része kerül a képre.
  bulbs: bulbs.map((l) => ({ ...l, color: lamp.color })), fire: { ...fire, x: fx, y: fire.height, z: fz }, lamp, tree, moon, sky,
  attic: { ...attic, size: ATTIC.lightmap, range: ATTIC.lightRange, gain: ATTIC.nightGain, glow: { ...ATTIC.spill, x: APART + ATTIC.spill.x } },
  cellar: { ...cellar, size: CELLAR.lightmap, range: CELLAR.lightRange, glow: { ...CELLAR.glow, x: CELLAR.glow.x - APART }, spill: { ...CELLAR.spill, x: CELLAR.spill.x - APART } },
  mine: { ...mine, size: MINE.lightmap.size, range: MINE.lightmap.range, sky: MINE.lightmap.sky, lights: mineLights },
  layers: { ...LIGHTMAP.layers, mine: MINE.lightmap.layers }, out: resolve('public/textures'),
}));
await vite.close();
const run = spawnSync(BLENDER, ['-b', '--factory-startup', '-P', 'tools/bake_lightmaps.py', '--', input], { stdio: 'inherit' });
process.exit(run.status ?? 1);

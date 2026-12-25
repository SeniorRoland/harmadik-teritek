// assets-src/models -> public/models/*.glb  (Meshopt + tömörített textúra)
// Bemenet lehet:  assets-src/models/armchair.glb
//           vagy: assets-src/models/armchair/  mappa, benne egy .gltf, a .bin és a textures mappa (Poly Haven)
// Használat: npm run assets            KTX2 textúra, a KTX-Software "ktx" parancsa kell hozzá
//            npm run assets -- --webp  WebP textúra, külön telepítés nélkül
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const SRC = 'assets-src/models', OUT = 'public/models';
const KEY_PROPS = new Set(['dining_table.glb', 'dining_chair.glb', 'dani_bust.glb', 'radio.glb']);
const texture = process.argv.includes('--webp') ? 'webp' : 'ktx2';

const require = createRequire(import.meta.url);
const pkgPath = join(dirname(require.resolve('@gltf-transform/cli')), '..', 'package.json');
const bin = require(pkgPath).bin;
const cli = join(dirname(pkgPath), typeof bin === 'string' ? bin : bin['gltf-transform']);

/** A .gltf gyakran egy szinttel mélyebben van, ha a zip saját mappát hozott létre. */
function findGltf(dir) {
  return readdirSync(dir, { recursive: true }).map((f) => join(dir, String(f)))
    .filter((f) => f.toLowerCase().endsWith('.gltf') && statSync(f).isFile()); // a zip mappaneve is végződhet .gltf-re
}

let failed = 0;
const jobs = [];
for (const e of readdirSync(SRC, { withFileTypes: true })) {
  if (e.isFile() && e.name.endsWith('.glb')) jobs.push({ input: join(SRC, e.name), f: e.name });
  if (!e.isDirectory()) continue;
  const found = findGltf(join(SRC, e.name));
  if (found.length === 1) jobs.push({ input: found[0], f: `${e.name}.glb` });
  else { failed++; console.error(`HIBA: ${e.name}: pontosan egy .gltf kell a mappába, most ${found.length} van.`); }
}
if (!jobs.length) { console.log(`Nincs feldolgozható modell itt: ${SRC}`); process.exit(failed ? 1 : 0); }
mkdirSync(OUT, { recursive: true });

for (const { input, f } of jobs) {
  const args = [cli, 'optimize', input, join(OUT, f),
    '--compress', 'meshopt', '--texture-compress', texture, '--texture-size', KEY_PROPS.has(f) ? '2048' : '1024'];
  const run = spawnSync(process.execPath, args, { stdio: ['ignore', 'ignore', 'inherit'] });
  if (run.status !== 0) { failed++; console.error(`HIBA: ${f}`); continue; }
  console.log(`${f}: kész, ${(statSync(join(OUT, f)).size / 1e6).toFixed(2)} MB`);
}
process.exit(failed ? 1 : 0);

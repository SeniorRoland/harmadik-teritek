// assets-src/models -> public/models/*.glb  (Meshopt + tömörített textúra)
// Bemenet lehet:  assets-src/models/armchair.glb
//           vagy: assets-src/models/armchair/  mappa, benne egy .gltf, a .bin és a textures mappa (Poly Haven)
// Használat: npm run assets            KTX2 textúra, a KTX-Software "ktx" parancsa kell hozzá
//            npm run assets -- --webp  WebP textúra, külön telepítés nélkül
//            npm run assets -- --webp firewood pot   csak a megnevezett modellek
// Csak az src/core/assetManifest.ts listájában szereplő modelleket dolgozza fel.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { prepare } from './prepare_model.mjs';

const SRC = 'assets-src/models', OUT = 'public/models';
const KEY_PROPS = new Set(['dining_table.glb', 'dining_chair.glb', 'dani_bust.glb', 'radio.glb', 'marci.glb', 'gabor.glb', 'tape_recorder.glb']);
/** Tenyérnyi tárgyak. */
const TINY = new Set(['light_switch.glb']);
/** Kisebb, de közelről is látszó tárgyak. */
const SMALL = new Set(['oil_lamp.glb']);
/** A túl részletes modellek: a csúcsok megtartott aránya és a megengedett eltérés. */
const SIMPLIFY = {
  'firewood.glb': [0.05, 0.01], 'glass_cup.glb': [0.06, 0.01], 'pot.glb': [0.12, 0.01],
  'window.glb': [0.3, 0.002], 'interior_door.glb': [0.2, 0.001], 'light_switch.glb': [0.15, 0.01],
  'shower_head.glb': [0.3, 0.002], 'washbasin.glb': [0.45, 0.002],
  'toilet_paper_holder.glb': [0.5, 0.003], 'telephone.glb': [0.4, 0.0006], 'sewing_machine.glb': [0.4, 0.001],
};
/** A lapot, a tokot és a kilincset a játék név szerint választja szét, ezért nem szabad összevonni őket. */
const SEPARATE = new Set(['mine_door.glb', 'interior_door.glb', 'front_door.glb', 'light_switch.glb', 'wall_lamp.glb', 'snow_plow.glb', 'tape_recorder.glb']);
/** Csontvázas, mozgó alakok. */
const CHARACTERS = new Set(['marci.glb', 'gabor.glb', 'masked.glb', 'dani_body.glb']);
const texture = process.argv.includes('--webp') ? 'webp' : 'ktx2';

const only = process.argv.slice(2).filter((a) => !a.startsWith('--')).map((a) => `${a}.glb`);
const listed = new Set([...readFileSync('src/core/assetManifest.ts', 'utf8').matchAll(/models\/(\w+\.glb)/g)].map((m) => m[1]));
const wanted = (f) => {
  if (!listed.has(f)) { console.log(`${f}: kihagyva, nincs a modell-listában`); return false; }
  return !only.length || only.includes(f);
};

const require = createRequire(import.meta.url);
const pkgPath = join(dirname(require.resolve('@gltf-transform/cli')), '..', 'package.json');
const bin = require(pkgPath).bin;
const cli = join(dirname(pkgPath), typeof bin === 'string' ? bin : bin['gltf-transform']);

/** A .gltf gyakran egy szinttel mélyebben van, ha a zip saját mappát hozott létre. */
function findGltf(dir) {
  const found = readdirSync(dir, { recursive: true }).map((f) => join(dir, String(f)))
    .filter((f) => f.toLowerCase().endsWith('.gltf') && statSync(f).isFile()); // a zip mappaneve is végződhet .gltf-re
  // Amit Blenderrel előkészítettünk, az a letöltött eredeti helyére lép.
  const ready = found.filter((f) => basename(f) === 'prepared.gltf');
  return ready.length ? ready : found;
}

let failed = 0;
const jobs = [];
for (const e of readdirSync(SRC, { withFileTypes: true })) {
  if (e.isFile() && e.name.endsWith('.glb') && wanted(e.name)) jobs.push({ input: join(SRC, e.name), f: e.name });
  if (!e.isDirectory() || !wanted(`${e.name}.glb`)) continue;
  const found = findGltf(join(SRC, e.name));
  if (found.length === 1) jobs.push({ input: found[0], f: `${e.name}.glb` });
  else { failed++; console.error(`HIBA: ${e.name}: pontosan egy .gltf kell a mappába, most ${found.length} van.`); }
}
if (!jobs.length) { console.log(`Nincs feldolgozható modell itt: ${SRC}`); process.exit(failed ? 1 : 0); }
mkdirSync(OUT, { recursive: true });

const temp = mkdtempSync(join(tmpdir(), 'modellek-'));
for (const { input: raw, f } of jobs) {
  let input;
  try { input = await prepare(f, raw, join(temp, f)); } catch (e) { failed++; console.error(`HIBA: ${f}: ${e.message}`); continue; }
  const args = [cli, 'optimize', input, join(OUT, f),
    '--compress', 'meshopt', '--texture-compress', texture, '--texture-size', KEY_PROPS.has(f) ? '2048' : TINY.has(f) ? '256' : SMALL.has(f) ? '512' : '1024'];
  const simplify = SIMPLIFY[f];
  if (SEPARATE.has(f) || f === 'window.glb' || f === 'shower_tray.glb') args.push('--instance', 'false'); // az openings.ts nem ismeri a példányosítást
  if (SEPARATE.has(f)) args.push('--flatten', 'false', '--join', 'false');
  if (CHARACTERS.has(f)) args.push('--simplify', 'false', '--flatten', 'false', '--join', 'false', '--instance', 'false', '--palette', 'false'); // a csontokhoz kötött háló maradjon érintetlen
  if (f === 'snow_plow.glb') args.push('--simplify', 'false', '--palette', 'false'); // az ajtó pereme és az anyagok neve kell a játéknak
  if (f === 'bicycle.glb') args.push('--simplify', 'false', '--palette', 'false'); // az előkészítés már egyszerűsítette
  if (f === 'front_door.glb') args.push('--simplify', 'false'); // a lap és a tok határán kell a háromszöghatár
  if (simplify) args.push('--simplify-ratio', String(simplify[0]), '--simplify-error', String(simplify[1]));
  const run = spawnSync(process.execPath, args, { stdio: ['ignore', 'ignore', 'inherit'] });
  if (run.status !== 0) { failed++; console.error(`HIBA: ${f}`); continue; }
  console.log(`${f}: kész, ${(statSync(join(OUT, f)).size / 1e6).toFixed(2)} MB`);
}
rmSync(temp, { recursive: true });
process.exit(failed ? 1 : 0);

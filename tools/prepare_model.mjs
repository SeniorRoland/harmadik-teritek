// A fürdő modelljeinek igazítása tömörítés előtt: felesleges részek, formátum, irány. Az optimize-assets.mjs hívja.
import { getBounds, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { metalRough, prune, unweld } from '@gltf-transform/functions';

const nodesNamed = (doc, pattern) => doc.getRoot().listNodes().filter((n) => n.getMesh() && pattern.test(`${n.getName()} ${n.getMesh().getName()}`));
function drop(doc, pattern) {
  const found = nodesNamed(doc, pattern);
  if (!found.length) throw new Error(`Nincs ilyen rész: ${pattern}`);
  for (const n of found) n.dispose();
}

/** Az összefüggő darabok háromszögei: a közös helyű csúcsok egy darabhoz tartoznak. */
function pieces(position) {
  const parent = new Map(), key = (i) => position.getElement(i, []).map((v) => v.toFixed(4)).join();
  const root = (k) => { while (parent.get(k) !== k) k = parent.get(k); return k; };
  const corners = Array.from({ length: position.getCount() }, (_, i) => key(i));
  for (const k of corners) parent.set(k, k);
  for (let i = 0; i < corners.length; i += 3) for (const k of [1, 2]) parent.set(root(corners[i + k]), root(corners[i]));
  const out = new Map();
  for (let i = 0; i < corners.length; i += 3) { const r = root(corners[i]); out.set(r, [...out.get(r) ?? [], i, i + 1, i + 2]); }
  return [...out.values()];
}

const STEPS = {
  /** A folyó víz és az animációja nem kell. */
  'washbasin.glb': (doc) => {
    drop(doc, /water/i);
    for (const a of doc.getRoot().listAnimations()) a.dispose();
    for (const s of doc.getRoot().listSkins()) s.dispose();
  },
  /** A lefolyó szifonja a padló alatt lenne. */
  'shower_tray.glb': (doc) => drop(doc, /^\S+ Object_57$/),
  /** Az üveget a játék adja; a régi anyagformátumot a Three.js nem ismeri. */
  'bathroom_mirror.glb': async (doc) => { drop(doc, /^Mirror/); await doc.transform(metalRough()); },
  /** Fekvő modell, falra fordítva. A két fénycső külön `bulb` rész, hogy csak az világítson. */
  'wall_lamp.glb': async (doc) => {
    await doc.transform(unweld());
    const [node] = nodesNamed(doc, /./), mesh = node.getMesh(), [body] = mesh.listPrimitives();
    const position = body.getAttribute('POSITION'), all = pieces(position);
    const height = (tris) => { const y = tris.map((i) => position.getElement(i, [])[2]); return [Math.min(...y), Math.max(...y)]; };
    // A csövek hosszúak, és nem érnek le a talpig.
    const long = (tris) => { const x = tris.map((i) => position.getElement(i, [])[0]); return Math.max(...x) - Math.min(...x) > 1.5; };
    const tubes = all.filter((t) => long(t) && height(t)[0] > 0.03);
    if (tubes.length !== 2) throw new Error(`Két fénycső kellene, ${tubes.length} van.`);
    const take = (tris) => {
      const p = body.clone();
      for (const s of body.listSemantics()) {
        const a = body.getAttribute(s), size = a.getElementSize(), array = new Float32Array(tris.length * size);
        tris.forEach((i, k) => array.set(a.getElement(i, []), k * size));
        p.setAttribute(s, doc.createAccessor().setType(a.getType()).setArray(array).setBuffer(doc.getRoot().listBuffers()[0]));
      }
      return p;
    };
    const bulb = take(tubes.flat()).setMaterial(body.getMaterial().clone().setName('bulb'));
    const rest = take(all.filter((t) => !tubes.includes(t)).flat());
    mesh.removePrimitive(body).addPrimitive(rest);
    node.getParentNode().addChild(doc.createNode('bulb').setMatrix(node.getMatrix()).setMesh(doc.createMesh('bulb').addPrimitive(bulb)));
    const scene = doc.getRoot().listScenes()[0], turn = doc.createNode('front').setRotation([Math.SQRT1_2, 0, 0, Math.SQRT1_2]);
    for (const c of scene.listChildren()) turn.addChild(c);
    scene.addChild(turn);
  },
};

/** Ha a modellnek van igazítása, elvégzi, és a kész fájl útvonalát adja vissza; különben a bemenetet. */
export async function prepare(file, input, output) {
  if (!STEPS[file]) return input;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), doc = await io.read(input);
  await STEPS[file](doc);
  await doc.transform(prune());
  await io.write(output, doc);
  const { min, max } = getBounds(doc.getRoot().listScenes()[0]);
  console.log(`${file}: igazítva, ${max.map((v, i) => (v - min[i]).toFixed(3)).join(' × ')}`);
  return output;
}

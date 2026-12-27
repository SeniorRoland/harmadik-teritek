// A modellek igazítása tömörítés előtt: felesleges részek, formátum, irány. Az optimize-assets.mjs hívja.
import { getBounds, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { metalRough, prune, simplifyPrimitive, unweld, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp'; // a @gltf-transform/cli hozza magával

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

/** Az alapszín képére rajzol. Az `svg` a kép méretét kapja, és a rárajzolandó elemeket adja vissza. */
const plowPaint = (doc) => doc.getRoot().listMaterials().find((m) => m.getName() === 'plow');
async function paint(doc, svg, material = doc.getRoot().listMaterials()[0]) {
  const map = material.getBaseColorTexture(), image = sharp(map.getImage()), { width, height } = await image.metadata();
  const over = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${svg(width)}</svg>`);
  map.setImage(await image.composite([{ input: over }]).png().toBuffer()).setMimeType('image/png');
}

const STEPS = {
  /** Előtte: tools/convert_plow.py. A feliratok és a rendszám lekerülnek, a piros festés közútkezelői narancs lesz. */
  'snow_plow.glb': async (doc) => {
    const red = [[0.817, 0.32, 0.066, 0.078], [0.803, 0.515, 0.078, 0.103], [0.327, 0.5, 0.042, 0.13], [0.438, 0.086, 0.013, 0.034], [0.26, 0.15, 0.015, 0.034]];
    await paint(doc, (w) => `${red.map(([x, y, a, b]) => `<rect x="${x * w}" y="${y * w}" width="${a * w}" height="${b * w}" fill="#921715"/>`).join('')}<rect x="${0.013 * w}" y="${0.562 * w}" width="${0.066 * w}" height="${0.058 * w}" fill="#b9b9b4"/>`, plowPaint(doc));
    const map = plowPaint(doc).getBaseColorTexture(), { data, info } = await sharp(map.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 3) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]], red = Math.max(0, r - Math.max(g, b));
      // A hátsó lámpa élénk pirosa marad.
      if (r > 225 && g < 60) continue;
      data[i] = Math.min(255, r + red * 0.35);
      data[i + 1] = Math.min(255, g + red * 0.5);
    }
    map.setImage(await sharp(data, { raw: info }).png().toBuffer()).setMimeType('image/png');
  },
  /** A tárcsa közepéről a szovjet címer, hátulról a falba szúró vezeték lekerül. */
  'telephone.glb': async (doc) => {
    await paint(doc, (w) => `<circle cx="${w * 0.6235}" cy="${w * 0.777}" r="${w * 0.038}" fill="#f8f2d3"/>`);
    await doc.transform(unweld());
    let removed = 0;
    for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
      const position = p.getAttribute('POSITION'), all = pieces(position);
      const wire = all.filter((t) => Math.max(...t.map((i) => position.getElement(i, [])[1])) > 20);
      if (!wire.length) continue;
      removed += wire.length;
      const drop = new Set(wire.flat()), keep = Array.from({ length: position.getCount() }, (_, i) => i).filter((i) => !drop.has(i));
      p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(keep)).setBuffer(doc.getRoot().listBuffers()[0]));
    }
    if (!removed) throw new Error('Nincs meg a hátsó vezeték.');
    await doc.transform(weld());
  },
  /** Szénporos ujjnyomok a bögre oldalán: négy ujj egymás alatt és a hüvelykujj. A kép vízszintes iránya a bögre magassága. */
  'mug.glb': (doc) => paint(doc, (w) => {
    const prints = [[0.385, 0.43, 1], [0.42, 0.445, 0.95], [0.456, 0.44, 0.9], [0.49, 0.425, 0.7], [0.41, 0.585, 1.1]];
    return `<defs><filter id="r" x="-50%" y="-50%" width="200%" height="200%"><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="${w * 0.012}"/><feGaussianBlur stdDeviation="${w * 0.0012}"/></filter>
      <pattern id="p" width="${w * 0.0022}" height="${w * 0.0022}" patternUnits="userSpaceOnUse" patternTransform="rotate(70)"><rect width="100%" height="100%" fill="#0d0b0a" fill-opacity="0.62"/><rect width="55%" height="100%" fill="#0d0b0a"/></pattern></defs>
      <g filter="url(#r)">${prints.map(([x, y, s]) => `<ellipse cx="${x * w}" cy="${y * w}" rx="${0.0135 * w * s}" ry="${0.021 * w * s}" fill="url(#p)" fill-opacity="0.9"/><ellipse cx="${x * w}" cy="${(y + 0.022) * w}" rx="${0.009 * w}" ry="${0.03 * w}" fill="#17120e" fill-opacity="0.3"/>`).join('')}</g>`;
  }),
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
  /** A hátsó kábel a falba lógna. Az ajtó a modellben nyitva áll, így is marad; csak az üvege miatt áttetsző. */
  'washing_machine.glb': (doc) => {
    const part = (name) => doc.getRoot().listNodes().find((n) => n.getName() === name);
    for (const n of part('cable_low').listChildren()) n.dispose();
    const door = part('door_low');
    const own = new Set(door.listChildren().map((n) => n.getMesh())), glass = doc.getRoot().listMaterials()[0], solid = glass.clone().setName('body').setAlphaMode('OPAQUE');
    glass.setName('door');
    for (const m of doc.getRoot().listMeshes()) if (!own.has(m)) for (const p of m.listPrimitives()) p.setMaterial(solid);
  },
  /** A törölköző majdnem egymillió háromszög: csak azt egyszerűsítjük, a rúd marad. */
  'towel_rack.glb': async (doc) => {
    await MeshoptSimplifier.ready;
    await doc.transform(weld());
    for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
      if (p.getMaterial().getName() === 'Material.002') simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: 0.02, error: 0.01 });
    }
  },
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

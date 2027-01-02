// A modellek igazítása tömörítés előtt: felesleges részek, formátum, irány. Az optimize-assets.mjs hívja.
import { getBounds, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { flatten, join, metalRough, prune, simplifyPrimitive, unweld, weld } from '@gltf-transform/functions';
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
  const root = (k) => { while (parent.get(k) !== k) { parent.set(k, parent.get(parent.get(k))); k = parent.get(k); } return k; };
  const corners = Array.from({ length: position.getCount() }, (_, i) => key(i));
  for (const k of corners) parent.set(k, k);
  for (let i = 0; i < corners.length; i += 3) for (const k of [1, 2]) parent.set(root(corners[i + k]), root(corners[i]));
  const out = new Map();
  for (let i = 0; i < corners.length; i += 3) { const r = root(corners[i]); if (!out.has(r)) out.set(r, []); out.get(r).push(i, i + 1, i + 2); }
  return [...out.values()];
}

/** Az alapszín képére rajzol. Az `svg` a kép méretét kapja, és a rárajzolandó elemeket adja vissza. */
const plowPaint = (doc) => doc.getRoot().listMaterials().find((m) => m.getName() === 'plow');
async function paint(doc, svg, material = doc.getRoot().listMaterials()[0]) {
  const map = material.getBaseColorTexture(), image = sharp(map.getImage()), { width, height } = await image.metadata();
  const over = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${svg(width)}</svg>`);
  map.setImage(await image.composite([{ input: over }]).png().toBuffer()).setMimeType('image/png');
}

/** Az alapszín képének egy tiszta foltját másolja a feliratra. A `spots` elemei: a felirat sarkai és a forrás eltolása, a kép szélességéhez mérve. */
async function patch(doc, material, spots) {
  const map = doc.getRoot().listMaterials().find((m) => m.getName() === material).getBaseColorTexture();
  let image = map.getImage();
  for (const { points, dx } of spots) {
    const { width: w } = await sharp(image).metadata(), at = points.map((p) => p.map((c) => Math.round(c * w)));
    const [x0, y0, x1, y1] = [0, 1].flatMap((k) => at.map((p) => p[k])).reduce((b, c, i) => { const y = i >= at.length ? 1 : 0; b[y] = Math.min(b[y], c); b[y + 2] = Math.max(b[y + 2], c); return b; }, [Infinity, Infinity, 0, 0]);
    const width = x1 - x0, height = y1 - y0, soft = Math.round(w * 0.0012);
    const mask = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><polygon points="${at.map(([x, y]) => `${x - x0},${y - y0}`).join(' ')}" fill="#fff"/></svg>`)).blur(soft).png().toBuffer();
    const clean = await sharp(image).extract({ left: x0 + Math.round(dx * w), top: y0, width, height }).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
    image = await sharp(image).composite([{ input: clean, left: x0, top: y0 }]).png().toBuffer();
  }
  map.setImage(image).setMimeType('image/png');
}

/** A beszkennelt kerékpár két kereke: középpont (z, y), a kerék síkjának x helye a tengelynél és a dőlése. */
const WHEELS = [[1.547, -1.597, 3.397, 0.145], [0.262, -1.609, 3.39, 0.115]];

const STEPS = {
  /** A modellben két ajtó van: a csukott kell. A lap, a kilincs és a tok neve a játéknak kell. */
  'mine_door.glb': (doc) => {
    drop(doc, /_2__0/);
    for (const [pattern, name] of [[/door__0/, 'leaf'], [/handel__0/, 'handle'], [/f__0/, 'frame']]) {
      const [node, more] = nodesNamed(doc, pattern);
      if (!node || more) throw new Error(`Egyetlen ilyen részt vártam: ${pattern}`);
      node.setName(name);
    }
  },
  /** A márkanevek lekerülnek. A tekercsek (`reelLeft`, `reelRight`) és a kivezérlésmérők mutatói (`needleLeft`, `needleRight`) külön mozgathatók, a középpontjuk körül. */
  'tape_recorder.glb': async (doc) => {
    await patch(doc, 'DETAILS', [
      { points: [[0.676, 0.668], [0.691, 0.668], [0.7265, 0.725], [0.7265, 0.732], [0.71, 0.732], [0.674, 0.678]], dx: 0.028 },
      { points: [[0.817, 0.777], [0.844, 0.777], [0.844, 0.8035], [0.817, 0.8035]], dx: -0.0265 },
      { points: [[0.843, 0.777], [0.87, 0.777], [0.87, 0.8035], [0.843, 0.8035]], dx: -0.0525 },
    ]);
    doc.getRoot().listMaterials().find((m) => m.getName() === 'DETAILS').setAlphaMode('OPAQUE');
    const scene = doc.getRoot().listScenes()[0], buffer = doc.getRoot().listBuffers()[0];
    const parts = [[/WHEEL_A/, 'reelLeft'], [/WHEEL_B/, 'reelRight'], [/METER_A/, 'needleLeft', true], [/METER_B/, 'needleRight', true]];
    for (const [pattern, name, foot] of parts) {
      const [node, more] = nodesNamed(doc, pattern);
      if (!node || more) throw new Error(`Egyetlen ilyen részt vártam: ${pattern}`);
      const m = node.getWorldMatrix(), { min, max } = getBounds(node), v = [];
      const pivot = [(min[0] + max[0]) / 2, foot ? min[1] : (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
      for (const p of node.getMesh().listPrimitives()) for (const [semantic, w] of [['POSITION', 1], ['NORMAL', 0]]) {
        const a = p.getAttribute(semantic), array = new Float32Array(a.getCount() * 3);
        for (let i = 0; i < a.getCount(); i++) {
          a.getElement(i, v);
          const q = [0, 1, 2].map((k) => m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + w * (m[12 + k] - pivot[k])), size = w || Math.hypot(...q) || 1;
          array.set(q.map((c) => c / size), i * 3);
        }
        p.setAttribute(semantic, doc.createAccessor().setType('VEC3').setArray(array).setBuffer(buffer));
      }
      scene.addChild(doc.createNode(name).setTranslation(pivot).setMesh(node.getMesh()));
      node.dispose();
    }
  },
  /** A szkennelt betonlap, a fű, a pedál alatti betontömb és a lebegő küllődarabok lekerülnek; a küllők helyére újak jönnek. */
  'bicycle.glb': async (doc) => {
    await doc.transform(flatten(), join(), unweld());
    const meshes = doc.getRoot().listNodes().filter((n) => n.getMesh());
    if (meshes.length !== 1 || meshes[0].getMesh().listPrimitives().length !== 1) throw new Error('Egyetlen hálót vártam.');
    const [node] = meshes, [p] = node.getMesh().listPrimitives(), position = p.getAttribute('POSITION'), m = node.getWorldMatrix(), v = [];
    const at = (i) => { position.getElement(i, v); return [0, 1, 2].map((k) => m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k]); };
    const tyre = ([x, y, z]) => y > -1.973 && WHEELS.some(([cz, cy, cx, tilt]) => Math.abs(Math.hypot(z - cz, y - cy) - 0.36) < 0.03 && Math.abs(x - cx - tilt * (y - cy)) < 0.036);
    const keep = [];
    for (const piece of pieces(position)) {
      if (piece.length < 900) continue;
      for (let i = 0; i < piece.length; i += 3) if ([0, 1, 2].every((k) => { const q = at(piece[i + k]); return q[1] > -1.848 || tyre(q); })) keep.push(piece[i], piece[i + 1], piece[i + 2]);
    }
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(keep)).setBuffer(doc.getRoot().listBuffers()[0]));
    // Itt egyszerűsödik, mert a vékony küllőket az általános egyszerűsítés eltüntetné.
    await doc.transform(weld());
    await MeshoptSimplifier.ready;
    simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: 0.06, error: 0.002 });
    const material = p.getMaterial();
    material.setExtension('KHR_materials_specular', null).setMetallicFactor(0).setRoughnessFactor(0.7);
    const points = [], normals = [];
    for (const [cz, cy, cx, tilt] of WHEELS) for (let s = 0; s < 36; s++) {
      const a = (s / 36) * Math.PI * 2, b = a + (s % 4 < 2 ? 0.9 : -0.9), side = s % 2 ? 0.03 : -0.03;
      const end = (angle, radius, off) => { const y = Math.sin(angle) * radius; return [cx + tilt * y + off, cy + y, cz + Math.cos(angle) * radius]; };
      const from = end(b, 0.02, side), to = end(a, 0.338, 0), t = 0.0011;
      const along = to.map((c, k) => c - from[k]), size = Math.hypot(...along), cross = ([a1, a2, a3], [b1, b2, b3]) => [a2 * b3 - a3 * b2, a3 * b1 - a1 * b3, a1 * b2 - a2 * b1];
      const e = cross(along.map((c) => c / size), [1, 0, 0]), u = e.map((c) => c / Math.hypot(...e)), w = cross(along.map((c) => c / size), u);
      const ring = [0, 1, 2].map((k) => { const g = (k / 3) * Math.PI * 2; return u.map((c, h) => c * Math.cos(g) + w[h] * Math.sin(g)); });
      for (let k = 0; k < 3; k++) {
        const [n, q] = [ring[k], ring[(k + 1) % 3]], put = (o, d) => { points.push(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); normals.push(...d); };
        put(from, n); put(to, n); put(to, q); put(from, n); put(to, q); put(from, q);
      }
    }
    const buffer = doc.getRoot().listBuffers()[0], accessor = (array) => doc.createAccessor().setType('VEC3').setArray(new Float32Array(array)).setBuffer(buffer);
    const steel = doc.createMaterial('spokes').setBaseColorFactor([0.23, 0.22, 0.2, 1]).setMetallicFactor(0.6).setRoughnessFactor(0.55).setDoubleSided(true);
    const spokes = doc.createPrimitive().setAttribute('POSITION', accessor(points)).setAttribute('NORMAL', accessor(normals)).setMaterial(steel);
    doc.getRoot().listScenes()[0].addChild(doc.createNode('spokes').setMesh(doc.createMesh('spokes').addPrimitive(spokes)));
    await doc.transform(weld());
  },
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

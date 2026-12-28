import { LinearFilter, NoColorSpace, type Object3D, SRGBColorSpace, type Texture, TextureLoader } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { COAL_PRINTS, FOOTPRINTS, LIGHTMAP, type SoleId, TUNNEL } from '../config';
import { SURFACE_IDS } from '../world/surfaces';
import type { World } from '../world/World';
import { MODELS, OPENING_IDS } from './assetManifest';

export type LightmapName = keyof typeof LIGHTMAP.layers;

export interface LoadedAssets extends Record<LightmapName, Map<string, Texture>> {
  /** Mellszobrok a záró jelenethez és a fényképhez. */
  faces: Partial<Record<'dani' | 'antal', Object3D>>;
  /** Dani teste belső nézethez. */
  body: Object3D | undefined;
}

/**
 * Betölti a modelleket, a textúrákat és a fénytérképeket. Hiányzó fájl nem állítja meg a játékot:
 * a szürke doboz, az egyszínű felület vagy a pótfény marad. A fénytérkép rétegeit adja vissza.
 */
export async function loadAssets(world: World, onProgress: (done: number) => void): Promise<LoadedAssets> {
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), textures = new TextureLoader();
  const missing: string[] = [];
  const url = (file: string) => import.meta.env.BASE_URL + file;
  const attempt = async <T>(file: string, load: () => Promise<T>): Promise<T | undefined> => {
    try { return await load(); } catch { missing.push(file); return undefined; }
  };
  const texture = (file: string) => attempt(file, () => textures.loadAsync(url(file)));
  const lightmaps = { house: new Map<string, Texture>(), ground: new Map<string, Texture>(), attic: new Map<string, Texture>(), cellar: new Map<string, Texture>() };
  const faces: LoadedAssets['faces'] = {};
  let body: Object3D | undefined;

  const jobs: Promise<void>[] = [...world.props.placeholders(), ...world.attic.placeholders()].map(async (id) => {
    const { file } = MODELS[id];
    const model: Object3D | undefined = (await attempt(file, () => gltf.loadAsync(url(file))))?.scene;
    if (model) world.attachProp(id, model);
  });
  for (const id of OPENING_IDS) jobs.push((async () => {
    const { file } = MODELS[id];
    const model: Object3D | undefined = (await attempt(file, () => gltf.loadAsync(url(file))))?.scene;
    if (model) world.attachOpening(id, model);
  })());
  jobs.push((async () => { body = (await attempt(MODELS.daniBody.file, () => gltf.loadAsync(url(MODELS.daniBody.file))))?.scene; })());
  for (const [who, { file }] of [['dani', MODELS.daniBust], ['antal', MODELS.antalBust]] as const) jobs.push((async () => {
    const model = (await attempt(file, () => gltf.loadAsync(url(file))))?.scene;
    if (model) faces[who] = model;
  })());
  jobs.push((async () => {
    const { file } = MODELS.lightSwitch, model = (await attempt(file, () => gltf.loadAsync(url(file))))?.scene;
    if (model) world.switches.attach(model);
  })(), (async () => {
    const { file } = MODELS.lamp, model = (await attempt(file, () => gltf.loadAsync(url(file))))?.scene;
    if (model) world.lamps.attach(model);
  })(), (async () => {
    const { file } = MODELS.wallLamp, model = (await attempt(file, () => gltf.loadAsync(url(file))))?.scene;
    if (model) world.lamps.attachWall(model);
  })(), (async () => {
    const map = await texture('textures/frost.webp');
    if (!map) return;
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    world.setFrost(map);
  })());
  jobs.push((async () => {
    const map = await texture('textures/needles.webp');
    if (map) world.surfaces.setNeedles(map);
  })());
  jobs.push((async () => {
    const map = await texture('textures/cobweb.webp');
    if (map) world.attic.setWebs(map);
  })());
  for (const id of SURFACE_IDS) jobs.push((async () => {
    const [color, normal, rough] = await Promise.all(['color', 'normal', 'rough'].map((k) => texture(`textures/${id}_${k}.webp`)));
    if (color && normal && rough) world.surfaces.apply(id, { color, normal, rough });
  })());
  for (const [id, { texture: name }] of Object.entries(FOOTPRINTS.soles)) jobs.push((async () => {
    const [color, normal] = await Promise.all([texture(`textures/${name}_color.webp`), texture(`textures/${name}_normal.webp`)]);
    if (!color || !normal) return;
    color.colorSpace = SRGBColorSpace;
    normal.colorSpace = NoColorSpace;
    color.anisotropy = normal.anisotropy = 8;
    const material = world.printMaterials[id as SoleId];
    material.setValues({ map: color, normalMap: normal, color: 0xffffff });
    material.needsUpdate = true;
  })());
  for (const sole of ['antal', 'stranger'] as const) jobs.push((async () => {
    const { texture: name } = TUNNEL.prints[sole], [color, normal] = await Promise.all([texture(`textures/${name}_color.webp`), texture(`textures/${name}_normal.webp`)]);
    if (color && normal) world.cellar.setPrint(sole, color, normal);
  })());
  jobs.push((async () => {
    const map = await texture(`textures/${COAL_PRINTS.texture}.webp`);
    if (!map) return;
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    world.coalPrints.material.map = map;
    world.coalPrints.material.needsUpdate = true;
  })());
  for (const name of ['house', 'ground', 'attic', 'cellar'] as const) for (const layer of LIGHTMAP.layers[name]) jobs.push((async () => {
    const map = await texture(`textures/lightmap_${name}_${layer}.webp`);
    if (!map) return;
    map.colorSpace = SRGBColorSpace;
    // Egy az egyben másoljuk, nem kell hozzá kicsinyített változat.
    map.generateMipmaps = false;
    map.minFilter = LinearFilter;
    lightmaps[name].set(layer, map);
  })());

  let done = 0;
  await Promise.all(jobs.map((j) => j.then(() => onProgress(++done / jobs.length))));
  if (missing.length) console.warn(`Hiányzó fájlok, helyettesítő látvánnyal: ${missing.join(', ')}`);
  return { ...lightmaps, faces, body };
}

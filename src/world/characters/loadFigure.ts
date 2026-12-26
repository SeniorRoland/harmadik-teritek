import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { CHARACTER } from '../../config';
import { MODELS } from '../../core/assetManifest';
import { floorHeight } from '../layout';
import { Character } from './Character';
import { createWalk, type Point, stepWalk } from './walk';

/** Amit a jelenetek egy szereplőtől kérnek. */
export type Figure = Pick<Character, 'object' | 'walk' | 'lookAt' | 'lampRaise' | 'eye' | 'strides' | 'snow' | 'speaking' | 'place' | 'go' | 'speak' | 'update'>
  & { readonly lamp: { steady: boolean; readonly object: Object3D } };

/** Hiányzó modell helyett: ugyanúgy járó szürke doboz. */
export class StandIn implements Figure {
  readonly object = new Group();
  readonly walk = createWalk(0, 0, 0);
  readonly eye = new Vector3();
  readonly lamp = { steady: false, object: new Group() };
  lookAt: Figure['lookAt'];
  lampRaise = 0;
  strides = 0;
  readonly snow = 0;
  readonly speaking = false;

  constructor(private readonly size: readonly [number, number, number]) {
    this.object.add(new Mesh(new BoxGeometry(...size).translate(0, size[1] / 2, 0), new MeshStandardMaterial({ color: 0x858585, roughness: 0.85 })), this.lamp.object);
  }

  place(x: number, z: number, yaw: number): void { Object.assign(this.walk, createWalk(x, z, yaw)); }
  go(...path: Point[]): void { this.walk.path = path; }
  speak(): void { /* a doboznak nincs szája */ }
  update(dt: number, player: Point): void {
    const { x, z } = this.walk;
    stepWalk(this.walk, dt, player, this.lookAt);
    this.strides += Math.hypot(this.walk.x - x, this.walk.z - z) / CHARACTER.stride;
    this.object.position.set(this.walk.x, floorHeight(this.walk.x, this.walk.z), this.walk.z);
    this.object.rotation.y = this.walk.yaw;
    this.eye.copy(this.object.position).setY(this.object.position.y + this.size[1] - 0.1);
  }
}

export async function loadFigure(id: 'marci'): Promise<Figure> {
  const { file, size } = MODELS[id];
  try {
    const { scene, animations } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL + file);
    return new Character(scene, animations);
  } catch {
    console.warn(`Hiányzó fájlok, helyettesítő látvánnyal: ${file}`);
    return new StandIn(size);
  }
}

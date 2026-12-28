import { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial, PointLight, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { FIGURES } from '../../config';
import { MODELS } from '../../core/assetManifest';
import { floorHeight } from '../layout';
import type { CarbideLamp } from './CarbideLamp';
import { Character, type FigureId, type Ride } from './Character';
import { createWalk, type Point, stepWalk } from './walk';

/** Amit a jelenetek egy szereplőtől kérnek. */
export type Figure = Pick<Character, 'object' | 'walk' | 'lookAt' | 'lampRaise' | 'dazzle' | 'bow' | 'offset' | 'eye' | 'strides' | 'snow' | 'speaking' | 'place' | 'go' | 'speak' | 'update' | 'dim' | 'sit' | 'stand' | 'glow'>
  & { readonly lamp: Lamp | undefined };
export type Lamp = Pick<CarbideLamp, 'steady' | 'object' | 'burning' | 'glare' | 'light'>;

/** Hiányzó modell helyett: ugyanúgy járó szürke doboz. */
export class StandIn implements Figure {
  readonly object = new Group();
  readonly walk = createWalk(0, 0, 0);
  readonly eye = new Vector3();
  readonly lamp: Lamp | undefined;
  dim = 1;
  readonly glow = { at: new Vector3(), color: new Color(0), level: 0 };
  private ride: Ride | undefined;
  lookAt: Figure['lookAt'];
  lampRaise = 0;
  dazzle = 0;
  bow = 0;
  readonly offset = new Vector3();
  strides = 0;
  readonly snow = 0;
  readonly speaking = false;

  constructor(private readonly size: readonly [number, number, number], private readonly self: (typeof FIGURES)[FigureId]) {
    this.walk.pace = self.pace;
    if (self.lamp) { this.lamp = { steady: false, object: new Group(), burning: 1, glare: 0, light: new PointLight(0xffffff, 0) }; this.object.add(this.lamp.object); }
    this.object.add(new Mesh(new BoxGeometry(...size).translate(0, size[1] / 2, 0), new MeshStandardMaterial({ color: 0x858585, roughness: 0.85 })));
  }

  place(x: number, z: number, yaw: number): void { this.ride = undefined; Object.assign(this.walk, createWalk(x, z, yaw), { pace: this.self.pace, haste: undefined }); }
  sit(ride: Ride): void { this.ride = ride; Object.assign(this.walk, createWalk(ride.x, ride.z, ride.yaw)); }
  stand(x: number, z: number, yaw: number): void { this.place(x, z, yaw); }
  go(...path: Point[]): void { this.walk.path = path; }
  speak(): void { /* a doboznak nincs szája */ }
  update(dt: number, player: Point): void {
    if (this.ride) { this.object.position.set(this.ride.x, this.ride.y, this.ride.z); return; }
    const { x, z } = this.walk;
    stepWalk(this.walk, dt, player, this.lookAt);
    this.strides += Math.hypot(this.walk.x - x, this.walk.z - z) / this.self.stride;
    this.object.position.set(this.walk.x, floorHeight(this.walk.x, this.walk.z), this.walk.z).add(this.offset);
    this.object.rotation.y = this.walk.yaw;
    this.eye.copy(this.object.position).setY(this.object.position.y + this.size[1] - 0.1);
  }
}

export async function loadFigure(id: FigureId): Promise<Figure> {
  const { file, size } = MODELS[id];
  try {
    const { scene, animations } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(import.meta.env.BASE_URL + file);
    return new Character(scene, animations, FIGURES[id]);
  } catch {
    console.warn(`Hiányzó fájlok, helyettesítő látvánnyal: ${file}`);
    return new StandIn(size, FIGURES[id]);
  }
}

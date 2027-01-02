import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, type Object3D, Vector3 } from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import { CHAPTER4 as C, GROUND, MINE as M, SPEAKERS } from '../config';
import { createHalo } from '../world/characters/CarbideLamp';
import { type Figure, loadFigure } from '../world/characters/loadFigure';
import type { Point } from '../world/characters/walk';
import { mineSnow } from '../world/mine/plan';
import type { World } from '../world/World';

const { torch: T } = C.pumps.gabor;
/** Gábor senkire nem vár az udvaron. */
export const NOBODY: Point = { x: 0, z: 0 };
/** Hova világít a lámpája a havon: a lábától mért távolság, a fél szélessége ott, és ekkora részig ér el. */
export interface Beam { from: number; to: number; halfAngle: number; level: number }

/** Gábor és a zseblámpája a bányánál. Az egyes jelenetek mozgatják; a fénye a havon a talajt követi. */
export class MineGabor {
  who: Figure | undefined;
  readonly torch = new Group();
  /** Merre fordul el a lámpa a testéhez képest, radián. */
  swing = 0;
  private readonly patch = new BufferGeometry();
  private readonly pool: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly halo = createHalo(T.color, T.halo);
  private readonly hand = new Vector3();
  private steps = 0;
  /** Hogyan beszél: kiabál, vagy egészen halk. */
  tone: 'gabor' | 'gaborShout' | 'gaborLow' = 'gabor';

  constructor(private readonly world: World, private readonly audio: AudioEngine) {
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!, [across, along] = T.grid, n = (across + 1) * (along + 1), uv = new Float32Array(n * 2), index: number[] = [];
    canvas.width = canvas.height = 128;
    // Elöl és oldalt elhal, középen a legerősebb.
    const image = g.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const u = (x + 0.5) / 64 - 1, v = 1 - (y + 0.5) / 128, side = Math.max(0, 1 - Math.abs(u) ** 2.4), far = Math.min(1, v / 0.1) * Math.max(0, 1 - v) ** 0.9, i = (y * 128 + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
      image.data[i + 3] = 255 * side * far;
    }
    g.putImageData(image, 0, 0);
    for (let j = 0, k = 0; j <= along; j++) for (let i = 0; i <= across; i++, k++) {
      uv[k * 2] = i / across;
      uv[k * 2 + 1] = j / along;
      if (i < across && j < along) index.push(k, k + 1, k + across + 1, k + 1, k + across + 2, k + across + 1);
    }
    this.patch.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    this.patch.setAttribute('uv', new BufferAttribute(uv, 2));
    this.patch.setIndex(index);
    this.pool = new Mesh(this.patch, new MeshBasicMaterial({ map: new CanvasTexture(canvas), color: T.color, transparent: true, blending: AdditiveBlending, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.pool.frustumCulled = false;
    this.pool.name = 'gaborPool';
    this.torch.name = 'gaborTorch';
    this.torch.visible = false;
    this.torch.add(this.pool, this.halo);
  }

  async load(): Promise<readonly Object3D[]> {
    if (!this.who) {
      const { world } = this, who = this.who = await loadFigure('gabor');
      who.dim = C.pumps.gabor.dim;
      who.place(C.pumps.gabor.path[0]!.x, C.pumps.gabor.path[0]!.z, Math.PI);
      who.update(0, NOBODY, world.probes, world.shownLamps());
      who.object.visible = false;
    }
    return [this.who.object, this.torch];
  }

  /** Csak akkor jár, ha épp látszik. */
  show(on: boolean, torch = on): void {
    if (this.who) this.who.object.visible = on;
    this.world.mineFigure = on ? this.who : undefined;
    this.torch.visible = on && torch;
  }

  place(x: number, z: number, yaw: number, pace?: number): void {
    const { who } = this;
    if (!who) return;
    who.place(x, z, yaw);
    if (pace !== undefined) who.walk.pace = pace;
    who.lookAt = undefined;
    who.dim = C.pumps.gabor.dim;
    who.bow = 0;
    this.swing = 0;
    this.steps = Math.floor(who.strides);
  }

  /** A neon és a tűz a konténerben világítja, kint nem. */
  private light(who: Figure): void {
    const { x, z } = who.walk, inside = x > M.container.x0 && x < M.container.x1 && z > M.container.z0 && z < M.container.z1, { glow } = who, { neon: N } = M;
    glow.level = inside ? C.burning.light : 0;
    glow.at.set(N.x, 2.1, N.z);
    glow.color.set(N.color);
  }

  update(dt: number, player: Point = NOBODY, loud = true): void {
    const { who, world, audio } = this;
    if (!who) return;
    this.light(who);
    who.update(dt, player, world.probes, world.shownLamps());
    const steps = Math.floor(who.strides);
    if (steps !== this.steps && loud) audio.play('npc_snow', { at: who.object.position });
    this.steps = steps;
  }

  /** A zseblámpa a kezében, és a fénye a havon. `toward`: mennyire világít a néző szemébe, 0..1. */
  shine(beam: Beam, toward = 0): void {
    const { who, torch } = this;
    if (!who || !torch.visible) return;
    const { x, z, yaw } = who.walk, sin = Math.sin(yaw), cos = Math.cos(yaw), y = who.object.position.y;
    this.halo.position.copy(this.hand.set(x + sin * T.ahead - cos * T.aside, y + T.height, z + cos * T.ahead + sin * T.aside));
    this.halo.scale.setScalar(T.halo * (1 + T.dazzle * toward));
    const at = this.patch.getAttribute('position') as BufferAttribute, [across, along] = T.grid, aim = yaw + this.swing;
    for (let j = 0, k = 0; j <= along; j++) {
      // Közel sűrűbb a rács: ott látszik jobban a hó egyenetlensége.
      const reach = beam.from + (beam.to - beam.from) * (j / along) ** 1.4;
      for (let i = 0; i <= across; i++, k++) {
        const a = aim + ((i / across) * 2 - 1) * beam.halfAngle, px = x + Math.sin(a) * reach, pz = z + Math.cos(a) * reach;
        at.setXYZ(k, px, GROUND.level + mineSnow(px, pz) + 0.035, pz);
      }
    }
    at.needsUpdate = true;
    this.pool.material.opacity = beam.level;
    this.pool.visible = beam.level > 0;
  }
  set haloOn(on: boolean) { this.halo.visible = on; }

  /** Az ő szája és hangja. */
  say(text: string): void {
    const { who, audio } = this, voice = SPEAKERS[this.tone];
    who?.speak(text, voice.pace);
    audio.speak(text, voice, who?.eye);
  }
  hush(): void { this.who?.speak('', 1); }
}

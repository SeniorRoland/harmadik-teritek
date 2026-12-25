import { Group, MathUtils, Matrix4, Mesh, MeshStandardMaterial, type Object3D, type Texture } from 'three';
import { INTERACT, SWITCH, SWITCHES } from '../config';
import { CapsuleCollider } from '../player/CapsuleCollider';
import { boxesGeometry } from './boxes';
import type { Box } from './layout';
import { bounds, flatten } from './openings';
import { RoomMaterials } from './RoomMaterials';

const [W, H, D] = SWITCH.size;

/** Villanykapcsolók a falon. A modell megérkezéséig egy kis doboz van a helyükön. */
export class Switches {
  readonly object = new Group();
  /** Célfelületek, a kapcsolónál kicsit nagyobbak. */
  readonly targets: readonly { room: string; collider: CapsuleCollider }[];
  private readonly materials = new RoomMaterials();
  private readonly mounts: { room: string; group: Group; lever: Group }[];
  private lit: ReadonlySet<string> = new Set();

  constructor() {
    this.object.name = 'switches';
    const box: Box = { x0: -W / 2, x1: W / 2, y0: -H / 2, y1: H / 2, z0: 0, z1: D };
    this.mounts = SWITCHES.map(({ room, x, z, yaw }) => {
      const group = new Group(), lever = new Group();
      group.name = `switch:${room}`;
      group.position.set(x, SWITCH.height, z);
      group.rotation.y = MathUtils.degToRad(yaw);
      lever.name = 'lever';
      const placeholder = new Mesh(boxesGeometry([box]), new MeshStandardMaterial({ color: 0x858585, roughness: 0.6 }));
      placeholder.name = 'placeholder';
      placeholder.receiveShadow = true;
      this.materials.track(room, placeholder.material);
      group.add(placeholder, lever);
      this.object.add(group);
      return { room, group, lever };
    });
    const half = Math.max(Math.max(W, H) / 2 + INTERACT.targetMargin, INTERACT.minTargetSize / 2);
    this.targets = SWITCHES.map(({ room, x, z }) => ({
      room,
      collider: new CapsuleCollider(boxesGeometry([{
        x0: x - half, x1: x + half, y0: SWITCH.height - half, y1: SWITCH.height + half, z0: z - half, z1: z + half,
      }])),
    }));
  }

  attach(model: Object3D): void {
    // A nyers modell eleje +X felé néz; a háta a falra, a közepe az origóba kerül.
    const parts = flatten(model), turn = new Matrix4().makeRotationY(-Math.PI / 2);
    for (const p of parts) p.geometry.applyMatrix4(turn);
    const plate = bounds(parts.filter((p) => !isLever(p.name))), scale = H / (plate.max.y - plate.min.y);
    const fit = new Matrix4().makeScale(scale, scale, scale)
      .setPosition(-scale * (plate.min.x + plate.max.x) / 2, -scale * (plate.min.y + plate.max.y) / 2, -scale * plate.min.z);
    for (const p of parts) p.geometry.applyMatrix4(fit);
    for (const { room, group, lever } of this.mounts) {
      const old = group.getObjectByName('placeholder') as Mesh | undefined;
      if (old) { group.remove(old); old.geometry.dispose(); (old.material as MeshStandardMaterial).dispose(); }
      for (const { name, geometry, material } of parts) {
        const mesh = new Mesh(geometry, this.materials.copy(room, material));
        mesh.receiveShadow = true;
        (isLever(name) ? lever : group).add(mesh);
      }
    }
    this.show(this.lit);
  }

  /** A billenő lefelé áll, ha ég a lámpa, különben felfelé. */
  show(lit: ReadonlySet<string>): void {
    this.lit = lit;
    for (const { room, lever } of this.mounts) lever.scale.y = lit.has(room) ? 1 : -1;
  }

  setEnvironment(room: string, map: Texture): void { this.materials.setEnvironment(room, map); }
}

const isLever = (name: string): boolean => /Plane\.?001/.test(name);

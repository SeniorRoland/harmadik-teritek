import {
  type BufferGeometry, BoxGeometry, Group, MathUtils, Mesh, type MeshStandardMaterial, type Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DOOR, type DoorDef } from '../config';
import { CapsuleCollider, resolveAll } from '../player/CapsuleCollider';

/** Az ajtólap a zsanértól a helyi +X irányba áll. */
function leafGeometry(def: DoorDef): BufferGeometry {
  const t = DOOR.thickness;
  const width = def.width - DOOR.gap, height = def.height - DOOR.gap;
  return new BoxGeometry(width, height, t).translate((width - t) / 2, height / 2, 0);
}

function handleGeometry(def: DoorDef): BufferGeometry {
  const { height, inset, size } = DOOR.handle;
  // Mindkét oldalon kilóg a lapból; az ütközésben nem vesz részt.
  return new BoxGeometry(size, size / 4, DOOR.thickness + size)
    .translate(def.width - DOOR.thickness / 2 - inset, height, 0);
}

export class Door {
  readonly id: string;
  readonly object = new Group();
  readonly collider: CapsuleCollider;
  /** Nyitottság radiánban, 0 = csukva. */
  angle: number;
  private target: number;
  private readonly closedYaw: number;
  private readonly turn: 1 | -1;

  constructor(private readonly def: DoorDef, material: MeshStandardMaterial) {
    this.id = def.id;
    const along = def.hinge === 'min' ? 1 : -1; // a zsanértól a lap felé
    const pivot = -along * (def.width - DOOR.thickness) / 2;
    if (def.wall === 'x') {
      this.object.position.set(def.x + pivot, 0, def.z);
      this.closedYaw = along === 1 ? 0 : Math.PI;
      this.turn = along * def.swing === 1 ? -1 : 1;
    } else {
      this.object.position.set(def.x, 0, def.z + pivot);
      this.closedYaw = along === 1 ? -Math.PI / 2 : Math.PI / 2;
      this.turn = along * def.swing === 1 ? 1 : -1;
    }
    this.angle = this.target = def.state === 'ajar' ? MathUtils.degToRad(DOOR.ajarAngleDeg) : 0;

    const leaf = leafGeometry(def), handle = handleGeometry(def);
    const mesh = new Mesh(mergeGeometries([leaf, handle]), material);
    handle.dispose();
    mesh.castShadow = mesh.receiveShadow = true;
    this.object.add(mesh);
    this.object.name = `door:${def.id}`;
    this.collider = new CapsuleCollider(leaf);
    this.applyAngle();
  }

  /** Az ajtónyílás közepe. */
  get x(): number { return this.def.x; }
  get z(): number { return this.def.z; }
  get locked(): boolean { return this.def.state === 'locked'; }
  /** Teljesen nyitva van, vagy éppen nyílik. A résnyire nyitott ajtó még nyitható. */
  get isOpen(): boolean { return this.target === MathUtils.degToRad(DOOR.openAngleDeg); }

  /** Kinyitja vagy becsukja. Hamis, ha zárva van. */
  toggle(): boolean {
    if (this.locked) return false;
    this.target = this.isOpen ? 0 : MathUtils.degToRad(DOOR.openAngleDeg);
    return true;
  }

  /** Átmenet nélkül kitárja (betöltéskor). */
  setOpen(): void {
    this.angle = this.target = MathUtils.degToRad(DOOR.openAngleDeg);
    this.applyAngle();
  }

  close(): void { this.target = 0; }

  /**
   * Továbbfordítja a lapot. Az útban állót eltolja; ha annak nincs hová mennie,
   * az ajtó megáll, és akkor folytatja, amikor szabad az út.
   */
  step(h: number, player: Vector3, colliders: readonly CapsuleCollider[], scratch: Vector3): void {
    if (this.angle === this.target) return;
    const previous = this.angle;
    const change = (MathUtils.degToRad(DOOR.openAngleDeg) / DOOR.openTime) * h;
    this.angle += MathUtils.clamp(this.target - this.angle, -change, change);
    this.applyAngle();
    if (!this.collider.overlaps(player)) return;
    scratch.copy(player);
    if (resolveAll(colliders, scratch)) { player.copy(scratch); return; }
    this.angle = previous;
    this.applyAngle();
  }

  private applyAngle(): void {
    this.object.rotation.y = this.closedYaw + this.turn * this.angle;
    this.object.updateMatrixWorld(true);
    this.collider.setTransform(this.object.matrixWorld);
  }
}

import {
  type BufferGeometry, BoxGeometry, Group, MathUtils, Mesh, type MeshStandardMaterial, type Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DOOR, type DoorDef, HOUSE } from '../config';
import { metricUv } from './boxes';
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
  /** Csukott állás iránya. */
  readonly closedYaw: number;
  /** Játék közben kulcsra zárták. */
  bolted = false;
  private placeholder: Mesh | undefined;
  private readonly turn: 1 | -1;

  constructor(readonly def: DoorDef, material: MeshStandardMaterial, outdoor?: MeshStandardMaterial) {
    this.id = def.id;
    const along = def.hinge === 'min' ? 1 : -1; // a zsanértól a lap felé
    const pivot = -along * (def.width - DOOR.thickness) / 2;
    const inset = (def.inset ?? 0) * def.swing;
    if (def.wall === 'x') {
      this.object.position.set(def.x + pivot, def.y ?? 0, def.z + inset);
      this.closedYaw = along === 1 ? 0 : Math.PI;
      this.turn = along * def.swing === 1 ? -1 : 1;
    } else {
      this.object.position.set(def.x + inset, def.y ?? 0, def.z + pivot);
      this.closedYaw = along === 1 ? -Math.PI / 2 : Math.PI / 2;
      this.turn = along * def.swing === 1 ? 1 : -1;
    }
    this.angle = this.target = def.state === 'ajar' ? MathUtils.degToRad(DOOR.ajarAngleDeg) : 0;

    const leaf = leafGeometry(def), handle = handleGeometry(def);
    const geometry = metricUv(mergeGeometries([leaf, handle]));
    if (outdoor) {
      // A lap kinti oldala az éjszaka fényét kapja. A doboz utolsó két lapja néz +Z és −Z felé, laponként hat index.
      const facing = def.wall === 'x' ? Math.cos(this.closedYaw) : Math.sin(this.closedYaw), open = def.outside ?? (def.z > HOUSE.depth / 2 ? 1 : -1);
      const start = facing * open > 0 ? 24 : 30, end = geometry.index!.count;
      geometry.addGroup(0, start, 0);
      geometry.addGroup(start, 6, 1);
      geometry.addGroup(start + 6, end - start - 6, 0);
    }
    const mesh = new Mesh(geometry, outdoor ? [material, outdoor] : material);
    handle.dispose();
    mesh.castShadow = mesh.receiveShadow = true;
    this.object.add(this.placeholder = mesh);
    this.object.name = `door:${def.id}`;
    this.collider = new CapsuleCollider(leaf);
    this.applyAngle();
  }

  /** Az ajtónyílás közepe. */
  get x(): number { return this.def.x; }
  get z(): number { return this.def.z; }
  /** Melyik tengely mentén fut a fala. */
  get wall(): 'x' | 'z' { return this.def.wall; }
  get locked(): boolean { return this.bolted || this.def.state === 'locked'; }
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

  /** A betöltött ajtólap a helyettesítő doboz helyére kerül. Az ütközés marad. */
  attach(leaf: readonly Mesh[]): void {
    if (this.placeholder) {
      this.object.remove(this.placeholder);
      this.placeholder.geometry.dispose();
      this.placeholder = undefined;
    }
    this.object.add(...leaf);
  }

  /** Csukottnak mutatja a lapot, akárhogy áll. Az ütközés nem változik. */
  lookClosed(on: boolean): void {
    this.object.rotation.y = this.closedYaw + (on ? 0 : this.turn * this.angle);
    this.object.updateMatrixWorld(true);
  }

  /** Ütéstől megrándul a lap (rad). Az ütközés nem változik. */
  shudder(by: number): void {
    this.object.rotation.y = this.closedYaw + this.turn * this.angle + by;
    this.object.updateMatrixWorld(true);
  }

  close(): void { this.target = 0; }
  /** Kinyitja vagy becsukja akkor is, ha a játékosnak zárva van. */
  swing(open: boolean): void { this.target = open ? MathUtils.degToRad(DOOR.openAngleDeg) : 0; }
  /** Átmenet nélkül becsukja. */
  shut(): void { this.angle = this.target = 0; this.applyAngle(); }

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

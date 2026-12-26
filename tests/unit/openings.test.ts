import { BackSide, Box3, BoxGeometry, type BufferGeometry, DoubleSide, FrontSide, Group, Mesh, MeshStandardMaterial, Texture, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DOOR, DOORS, HOUSE, WINDOW_MODEL, WINDOWS } from '../../src/config';
import { World } from '../../src/world/World';
import { doorParts, hasFrontModel, leafPlane } from '../../src/world/openings';

const wood = new MeshStandardMaterial();
const part = (name: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, material = wood) => {
  const mesh = new Mesh(new BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), material);
  mesh.name = name;
  return mesh;
};
/** A valódi modellek felépítése, egyszerű dobozokból. */
const interior = () => new Group().add(
  part('Door_MAT_Door_0', -0.6, 0.6, 0, 2.86, -0.02, 0.05), part('Handle_Front_0', 0.4, 0.55, 1.4, 1.5, 0.05, 0.11), part('Handle_Back_0', 0.4, 0.55, 1.4, 1.5, -0.08, -0.02),
  part('DoorFrame_0', -0.715, -0.6, 0, 3, -0.076, 0.038), part('DoorFrame_1', 0.6, 0.715, 0, 3, -0.076, 0.038),
  part('DoorFrame_2', -0.6, 0, 2.89, 3.005, -0.076, 0.038), part('DoorFrame_3', 0, 0.6, 2.89, 3.005, -0.076, 0.038),
);
const front = () => new Group().add(
  part('DOOR_BASE_0', -0.65, 0.65, 0, 2.36, -0.038, 0), part('DOOR_BASE_1', -0.75, -0.655, 0, 2.46, -0.05, 0.05), part('DOOR_BASE_2', 0.655, 0.75, 0, 2.46, -0.05, 0.05),
  part('DOOR_BASE_3', -0.655, 0, 2.37, 2.464, -0.05, 0.05), part('DOOR_BASE_4', 0, 0.655, 2.37, 2.464, -0.05, 0.05),
  part('DOORKNOB_0', 0.584, 0.64, 0.98, 1.2, 0, 0.05),
);
const box = (list: { geometry: BufferGeometry }[]) => {
  const b = new Box3();
  for (const { geometry } of list) { geometry.computeBoundingBox(); b.union(geometry.boundingBox!); }
  return b;
};

describe('ajtómodellek', () => {
  it.each(DOORS)('$id: a lap pontosan a régi ajtólap helyére kerül', (d) => {
    const outer = d.id === 'front';
    const { leaf } = doorParts(d, outer ? front() : interior());
    const b = box(leaf);
    expect(b.min.x).toBeCloseTo(-DOOR.thickness / 2);
    expect(b.max.x).toBeCloseTo(d.width - DOOR.gap - DOOR.thickness / 2);
    expect(b.min.y).toBeCloseTo(0);
    expect(b.max.y).toBeCloseTo(d.height - DOOR.gap);
  });
  it('a tok nem fordul az ajtóval, és körbefogja a nyílást', () => {
    const { frame } = doorParts(DOORS.find((d) => d.id === 'front')!, front());
    const b = box(frame);
    expect(b.min.x).toBeLessThan(-0.5);
    expect(b.max.x).toBeGreaterThan(0.5);
    expect(b.max.z - b.min.z).toBeGreaterThan(HOUSE.outerWall);
  });
  it.each(DOORS)('$id: a tok a falnyílás szélét is eltakarja', (d) => {
    const { frame } = doorParts(d, hasFrontModel(d) ? front() : interior());
    let side = Infinity, top = Infinity;
    for (const { geometry } of frame) {
      const p = geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        side = Math.min(side, Math.abs(p.getX(i)));
        if (Math.abs(p.getX(i)) < 0.3 && p.getY(i) > 1) top = Math.min(top, p.getY(i));
      }
    }
    expect(side).toBeLessThan(d.width / 2 - 0.001);
    expect(top).toBeLessThan(d.height - 0.001);
    expect(top).toBeGreaterThan(d.height - 0.03);
  });
  it('a bejárati tok díszléce a fal mindkét oldalán látszik', () => {
    const faces = new Set<number>();
    for (const { geometry: g } of doorParts(DOORS.find((d) => d.id === 'front')!, front()).frame) {
      const p = g.getAttribute('position'), n = g.getAttribute('normal');
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) > HOUSE.outerWall / 2 && p.getZ(i) * n.getZ(i) > 0) faces.add(Math.sign(p.getZ(i)));
    }
    expect(faces.size).toBe(2);
  });
  it('a bélés az ajtólapnál ketté van osztva, így egyik oldala sem kapja a másik tér fényét', () => {
    const def = DOORS.find((d) => d.id === 'front')!, { frame } = doorParts(def, front()), plane = leafPlane(def);
    const g = frame.find((p) => p.name === 'lining')!.geometry, p = g.getAttribute('position');
    for (let i = 0; i < p.count; i += 3) {
      const z = [0, 1, 2].map((k) => p.getZ(i + k));
      expect(Math.min(...z) >= plane - 1e-6 || Math.max(...z) <= plane + 1e-6).toBe(true);
    }
  });
  it('a belső ajtó fordított lapjai sem látszanak át', () => {
    const world = new World(), sides = new Set<number>();
    world.attachOpening('interiorDoor', interior());
    world.object.getObjectByName('frame:cellar')!.traverse((o) => { if (o instanceof Mesh) sides.add((o.material as MeshStandardMaterial).side); });
    expect([...sides]).toEqual([DoubleSide]);
  });
  it('a bejárati ajtónak mindkét oldalán van kilincse', () => {
    const { leaf } = doorParts(DOORS.find((d) => d.id === 'front')!, front());
    const b = box(leaf);
    expect(b.max.z).toBeCloseTo(-b.min.z, 3);
    expect(b.max.z).toBeGreaterThan(0.03);
  });
  it('a lapok kifelé néznek akkor is, ha a modellt tükrözni kell', () => {
    for (const id of ['front', 'back']) for (const { geometry: g } of doorParts(DOORS.find((d) => d.id === id)!, id === 'front' ? front() : interior()).leaf) {
      const p = g.getAttribute('position'), n = g.getAttribute('normal');
      const [a, b, c, m] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
      for (let i = 0; i < p.count; i += 3) {
        a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a);
        expect(b.cross(c).dot(m.fromBufferAttribute(n, i))).toBeGreaterThan(0);
      }
    }
  });
  it('a betöltött ajtó követi a nyitást, és a két oldala a saját tere fényét kapja', () => {
    const world = new World();
    world.attachOpening('frontDoor', front());
    const night = new Texture(), hall = new Texture();
    world.setEnvironment('outside', night);
    world.setEnvironment('hall', hall);
    const door = world.doors.find((d) => d.id === 'front')!;
    world.object.updateMatrixWorld(true);
    const at = (map: Texture) => {
      let sum = 0, n = 0;
      door.object.traverse((o) => {
        if (!(o instanceof Mesh) || (o.material as MeshStandardMaterial).envMap !== map) return;
        const p = o.geometry.getAttribute('position'), v = new Vector3();
        for (let i = 0; i < p.count; i++, n++) sum += v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).z;
      });
      return sum / n;
    };
    expect(at(night)).toBeGreaterThan(at(hall));
    const before = new Box3().setFromObject(door.object).getSize(new Vector3());
    door.setOpen();
    expect(new Box3().setFromObject(door.object).getSize(new Vector3()).z).toBeGreaterThan(before.z + 0.5);
  });
  it('a bejárati ajtó lapja vékony lemez: kívülről nem az előszoba fényét kapja', () => {
    const world = new World();
    world.attachOpening('frontDoor', front());
    const door = world.doors.find((d) => d.id === 'front')!.object;
    const [outside, inside] = ['leaf:outside', 'leaf:inside'].map((n) => door.getObjectByName(n) as Mesh<BufferGeometry, MeshStandardMaterial>);
    expect([outside!.material.side, inside!.material.side]).toEqual([FrontSide, BackSide]);
    expect(outside!.material).not.toBe(inside!.material);
    expect(outside!.material.userData['bulb']).toBeUndefined();
    // A tok nem osztozhat a lap egyoldalas anyagán, mert belülről eltűnne.
    const frame = world.object.getObjectByName('frame:front')!;
    frame.traverse((o) => { if (o instanceof Mesh) expect([outside!.material, inside!.material]).not.toContain(o.material); });
  });
  it('a kinyitott bejárati ajtó nem fordul bele a falba', () => {
    const world = new World();
    world.attachOpening('frontDoor', front());
    const door = world.doors.find((d) => d.id === 'front')!, { outerWall, depth } = HOUSE;
    door.setOpen();
    const b = new Box3().setFromObject(door.object.getObjectByName('leaf:outside')!);
    // A fal belső síkja mögé legfeljebb a zsanér melletti keskeny szél ér.
    expect(b.max.z).toBeLessThan(depth - outerWall / 2 + 0.06);
    expect(b.min.x).toBeGreaterThan(door.x);
    door.lookClosed(true);
    const closed = new Box3().setFromObject(door.object.getObjectByName('leaf:outside')!);
    expect(closed.min.z).toBeGreaterThan(depth - outerWall / 2 - 0.03);
  });
  it('1994-ben a nappali ajtaja csukva látszik, az ütközése nem változik', () => {
    const world = new World(), door = world.doors.find((d) => d.id === 'hall-living')!;
    const angle = door.angle, yaw = door.object.rotation.y;
    world.setPast(true);
    expect(door.object.visible).toBe(true);
    expect(door.object.rotation.y).not.toBeCloseTo(yaw);
    expect(door.angle).toBe(angle);
    world.setPast(false);
    expect(door.object.rotation.y).toBeCloseTo(yaw);
  });
});

describe('ablakmodell', () => {
  it.each(['window', 'interior_door', 'front_door'])('%s.glb nem használ példányosítást, mert a szétbontás nem ismeri', (name) => {
    const files = import.meta.glob<string>('../../public/models/{window,interior_door,front_door}.glb', { query: '?inline', import: 'default', eager: true });
    const header = atob(files[`../../public/models/${name}.glb`]!.split(',')[1]!);
    expect(header).toContain('KHR_mesh_quantization');
    expect(header).not.toContain('EXT_mesh_gpu_instancing');
  });
  it('a nyílás a modell eredeti keretmérete, 0,75 m-es mellvéddel', () => {
    for (const w of WINDOWS) expect([w.width, w.height, w.sill]).toEqual([2, 1.4, 0.75]);
  });
  it('a keret a nyílásban áll, a függöny a szobában lóg', () => {
    const world = new World();
    const model = new Group().add(part('Walnut', -1, 1, 0, 1.4, -0.075, 0.075), part('Curtain', -1.2, -0.65, -0.23, 1.5, 0.23, 0.36));
    world.attachOpening('window', model);
    for (const w of WINDOWS) {
      const g = world.object.getObjectByName(`window:${w.id}`)!, b = new Box3().setFromObject(g, true);
      expect(b.max.y).toBeCloseTo(w.sill + 1.5);
      expect(b.min.x).toBeGreaterThanOrEqual(w.x - 1.2 - 1e-6);
      expect(b.max.z).toBeCloseTo(HOUSE.depth - HOUSE.outerWall / 2 + WINDOW_MODEL.inset + 0.075);
      expect(b.min.z).toBeLessThan(HOUSE.depth - HOUSE.outerWall / 2 - 0.2);
    }
  });
});

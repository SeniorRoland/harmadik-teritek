import { Box3, PerspectiveCamera, Ray, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FAMILY_PHOTO_ALIGN as F, PLAYER } from '../../src/config';
import { familyPhotoPose, PhotoAlign, type View } from '../../src/interact/PhotoAlign';
import { past1994Boxes, propBoxes } from '../../src/world/propLayout';
import { World } from '../../src/world/World';

const rad = (d: number) => (d * Math.PI) / 180;
const pose = familyPhotoPose();
const exact: View = { x: F.camera.x, z: F.camera.z, yaw: pose.yaw, pitch: pose.pitch };

function run(a: PhotoAlign, seconds: number, cam = exact) {
  const events: string[] = [];
  for (let t = 0; t < seconds - 1e-9; t += 0.02) { const e = a.update(0.02, cam); if (e) events.push(e); }
  return events;
}
const opened = () => { const a = new PhotoAlign(); a.open(); return a; };

it('a kép nézőpontja a megadott célpontra néz', () => {
  const direction = new Vector3(-Math.sin(pose.yaw) * Math.cos(pose.pitch), Math.sin(pose.pitch), -Math.cos(pose.yaw) * Math.cos(pose.pitch));
  const want = new Vector3(F.target.x - F.camera.x, F.target.y - F.camera.y, F.target.z - F.camera.z).normalize();
  expect(direction.distanceTo(want)).toBeLessThan(1e-6);
});

it('a kép helye szabadon elérhető a játékosnak', () => {
  const feet = new Vector3(F.camera.x, 0, F.camera.z);
  expect(new World().colliders.some((c) => c.overlaps(feet))).toBe(false);
});

describe('fotóillesztés menete', () => {
  it('0,6 mp pontos tartás után 0,8 mp alatt ráugrik, 6 mp-ig látszik a múlt, majd visszatér', () => {
    const a = opened();
    expect(run(a, F.holdTime - 0.04)).toEqual([]);
    expect(a.phase).toBe('seeking');
    run(a, 0.1);
    expect(a.phase).toBe('snapping');
    expect(a.pastVisible).toBe(false);
    expect(run(a, F.snapTime)).toEqual(['past']);
    expect([a.phase, a.pastVisible, a.blend]).toEqual(['past', true, 1]);
    run(a, F.pastDuration / 2);
    expect(a.opacity).toBe(0);
    expect(run(a, F.pastDuration / 2)).toEqual([]);
    expect([a.phase, a.pastVisible]).toEqual(['returning', false]);
    expect(run(a, F.snapTime + 0.1)).toEqual(['done']);
    expect([a.phase, a.blend]).toEqual(['off', 0]);
  });
  it('a tartás megszakad, ha a játékos elnéz', () => {
    const a = opened();
    run(a, 0.4);
    run(a, 0.1, { ...exact, yaw: exact.yaw + rad(10) });
    run(a, 0.4);
    expect(a.phase).toBe('seeking');
  });
  it.each([
    ['0,40 m-re', { ...exact, x: exact.x - 0.4 }], ['7 fokkal félrenézve', { ...exact, yaw: exact.yaw + rad(7) }],
    ['7 fokkal lejjebb nézve', { ...exact, pitch: exact.pitch - rad(7) }],
  ])('%s nem illeszkedik', (_n, cam) => {
    const a = opened();
    run(a, 3, cam);
    expect(a.phase).toBe('seeking');
  });
  it('2 perc keresés után enged a tűrés, a visszatett kép ideje is beleszámít', () => {
    const a = opened();
    const loose = { ...exact, x: exact.x - 0.5, yaw: exact.yaw + rad(9) };
    run(a, 70, loose);
    a.close();
    a.open();
    run(a, 49, loose);
    expect(a.phase).toBe('seeking');
    run(a, 2, loose);
    expect(a.phase).not.toBe('seeking');
  });
  it('közeledve élesedik a kép és erősödik a jel', () => {
    const a = opened();
    run(a, 0.02, { ...exact, x: exact.x - 1.6 });
    const far = [a.score, a.blur];
    run(a, 0.02, { ...exact, x: exact.x - 0.6 });
    expect(a.score).toBeGreaterThan(far[0]!);
    expect(a.blur).toBeLessThan(far[1]!);
    run(a, 0.02);
    expect(a.score).toBe(1);
    expect(a.blur).toBe(0);
  });
  it('csak keresés közben tehető vissza', () => {
    const a = opened();
    expect(a.close()).toBe(true);
    a.open();
    run(a, F.holdTime + 0.1);
    expect(a.close()).toBe(false);
  });
  it('jelenetugráskor bármikor megszakítható', () => {
    const a = opened();
    run(a, F.holdTime + F.snapTime + 1);
    expect(a.pastVisible).toBe(true);
    a.cancel();
    expect([a.phase, a.pastVisible, a.blend, a.opacity]).toEqual(['off', false, 0, 0]);
  });
  it('zárva a kamera a játékosé', () => {
    const a = new PhotoAlign();
    expect(run(a, 2)).toEqual([]);
    expect([a.phase, a.blend, a.opacity]).toEqual(['off', 0, 0]);
  });
});

describe('1994', () => {
  const past = past1994Boxes();
  const camera = new PerspectiveCamera(F.verticalFovDeg, F.aspect, 0.05, 80);
  camera.position.set(F.camera.x, F.camera.y, F.camera.z);
  camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');
  camera.updateMatrixWorld(true);
  const visible = (b: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }) => {
    const p = new Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2).project(camera);
    return Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95 && p.z < 1;
  };
  it('három családi teríték és egy negyedik, üres', () => {
    expect(past.familySettings).toHaveLength(3);
    expect(past.emptySetting).toBeDefined();
  });
  it('a négy teríték és a karácsonyfa benne van a képben', () => {
    for (const b of [...past.familySettings, past.emptySetting, past.tree]) expect(visible(b)).toBe(true);
  });
  it('egyik tányért sem takarja szék, az üreset sem', () => {
    const eye = new Vector3(F.camera.x, F.camera.y, F.camera.z);
    for (const b of [...past.familySettings, past.emptySetting]) {
      const plate = new Vector3((b.x0 + b.x1) / 2, b.y0, (b.z0 + b.z1) / 2);
      const ray = new Ray(eye, plate.clone().sub(eye).normalize());
      const hidden = past.chairs.some((c) => {
        const hit = ray.intersectBox(new Box3(new Vector3(c.x0, c.y0, c.z0), new Vector3(c.x1, c.y1, c.z1)), new Vector3());
        return hit !== null && hit.distanceTo(eye) < plate.distanceTo(eye);
      });
      expect(hidden, `tányér: ${plate.x}; ${plate.z}`).toBe(false);
    }
  });
  it('az üres teríték ott van, ahol ma a harmadik', () => {
    const third = propBoxes().filter((p) => p.model === 'tableSetting').map((p) => p.box);
    expect(third.some((b) => Math.abs(b.x0 + b.x1 - past.emptySetting.x0 - past.emptySetting.x1) < 0.01
      && Math.abs(b.z0 + b.z1 - past.emptySetting.z0 - past.emptySetting.z1) < 0.01)).toBe(true);
  });
  it('a múlt bekapcsolva a jelen tárgyait elrejti, kikapcsolva visszahozza', () => {
    const world = new World();
    const door = world.doors.find((d) => d.id === 'hall-living')!;
    const shown = () => [world.props.present.visible, world.props.past1994.visible, door.object.visible];
    expect(shown()).toEqual([true, false, true]);
    world.setPast(true);
    expect(shown()).toEqual([false, true, false]);
    world.setPast(false);
    expect(shown()).toEqual([true, false, true]);
  });
});

it('a szemmagasság és a kép magassága közel van egymáshoz', () => expect(Math.abs(PLAYER.eyeHeight - F.camera.y)).toBeLessThan(0.2));

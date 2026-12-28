import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ATTIC as A, HOUSE, LADDER as L, LIGHTMAP, PLAYER } from '../../src/config';
import { PlayerController } from '../../src/player/PlayerController';
import { climbPath } from '../../src/sequences/climbPath';
import { HatchCull, seesHatch } from '../../src/world/hatchView';
import { floorHeight } from '../../src/world/layout';
import { createShell } from '../../src/world/Shell';
import { Surfaces } from '../../src/world/surfaces';
import { World } from '../../src/world/World';

const { hatch: H } = A;
const camera = (x: number, y: number, z: number, yaw: number, pitch: number) => {
  const c = new PerspectiveCamera(60, 16 / 9, 0.05, 100);
  c.position.set(x, y, z);
  c.rotation.set(pitch, yaw, 0, 'YXZ');
  return c;
};

describe('a ház és a padlás egymás fölött', () => {
  it('ugyanazon a helyen a két szintnek külön padlója van, és mindkettőn meg lehet állni', () => {
    const world = new World(), player = new PlayerController(world.colliders);
    for (const y of [0, A.rise]) {
      player.teleport(5.3, 4.55, y);
      world.update(0.5, player, { forward: 0, right: 0, fast: false, crouch: false }, 0);
      expect(player.position.y).toBeCloseTo(y);
    }
    expect(floorHeight(5, 5, A.rise)).toBe(A.rise);
    expect(floorHeight(5, 5)).toBe(0);
  });
  it('a mászó szeme végig a nyíláson belül megy át a födémen, és a járható helyen áll meg', () => {
    const at = { x: 0, y: 0, z: 0 }, pose = { yaw: 0, pitch: 0 }, near = 0.12;
    let last = 0;
    for (const up of [true, false]) for (let h = 0; h <= 1; h += 0.005) {
      climbPath(h, up, at, pose);
      if (at.y > HOUSE.ceiling - near && at.y < A.rise + near) {
        expect(at.x - near).toBeGreaterThan(H.x0); expect(at.x + near).toBeLessThan(H.x1);
        expect(at.z - near).toBeGreaterThan(H.z0); expect(at.z + near).toBeLessThan(H.z1);
      }
      if (h > 0) expect(at.y).toBeGreaterThan(last);
      last = at.y;
    }
    climbPath(1, true, at, pose);
    expect(at).toEqual({ x: L.top.x, y: expect.closeTo(A.rise + PLAYER.eyeHeight), z: L.top.z });
    expect(pose.yaw).toBeCloseTo((L.top.yawDeg * Math.PI) / 180);
  });
  it('a mennyezeten a feljárónál nyílás van, a sütött fénytérkép pedig ugyanoda esik, mint nélküle', () => {
    const { meshes, texelsPerMetre } = createShell(new Surfaces()), walls = meshes.find((m) => m.name === 'shell:walls')!.geometry;
    const p = walls.getAttribute('position'), n = walls.getAttribute('normal'), uv = walls.getAttribute('uv1'), index = walls.index!;
    let area = 0;
    const origins = new Set<string>();
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k)) as [number, number, number];
      if (n.getY(a) > -0.5 || p.getY(a) < HOUSE.ceiling - 0.01) continue;
      area += Math.abs((p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a)) - (p.getX(c) - p.getX(a)) * (p.getZ(b) - p.getZ(a))) / 2;
      const mx = (p.getX(a) + p.getX(b) + p.getX(c)) / 3, mz = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3;
      expect(mx > H.x0 && mx < H.x1 && mz > H.z0 && mz < H.z1).toBe(false);
      for (const v of [a, b, c]) origins.add([(uv.getX(v) * LIGHTMAP.size) / texelsPerMetre - p.getX(v), (uv.getY(v) * LIGHTMAP.size) / texelsPerMetre - p.getZ(v)].map((q) => q.toFixed(3)).join());
    }
    expect(origins.size).toBe(1);
    expect(area).toBeCloseTo((HOUSE.width + HOUSE.outerWall) * (HOUSE.depth + HOUSE.outerWall) - (H.x1 - H.x0) * (H.z1 - H.z0), 1);
  });
});

describe('átlátás a feljárón', () => {
  const up = A.rise + PLAYER.eyeHeight;
  it('csak nyitott létránál és a nyílás felé nézve látszik a másik szint', () => {
    const world = new World(), below = camera(6, 1.65, 7, 0, 0.7), away = camera(6, 1.65, 7, Math.PI, 0), above = camera(5.2, up, 4.6, -1.2, -1);
    const shown = (c: PerspectiveCamera) => { world.viewLevels(c); return [world.props.object.visible, world.attic.object.visible]; };
    expect(shown(below)).toEqual([true, false]);
    expect(shown(above)).toEqual([false, true]);
    expect(world.wholeHouse).toBe(false);
    world.ladder.set(true);
    expect(shown(below)).toEqual([true, true]);
    expect(shown(away)).toEqual([true, false]);
    expect(shown(above)).toEqual([true, true]);
    expect(world.wholeHouse).toBe(false);
    expect(shown(camera(2, up, 4.6, Math.PI / 2, 0))).toEqual([false, true]);
    expect(shown(away)).toEqual([true, false]);
    expect(world.wholeHouse).toBe(true);
  });
  it('a nappali közepéről vagy a hálóból nem', () => {
    expect(seesHatch(camera(2, 1.65, 5, -Math.PI / 2, 0.2))).toBe(false);
    expect(seesHatch(camera(10, 1.65, 6, Math.PI / 2, 0.2))).toBe(false);
  });
  it('fentről csak az marad meg, ami a nyíláson át látszhat, és utána minden visszakerül', () => {
    const root = new Group(), box = (x: number, z: number) => { const m = new Mesh(new BoxGeometry(0.2, 0.2, 0.2), new MeshBasicMaterial()); m.position.set(x, 0.1, z); root.add(m); return m; };
    const under = box(6, 5), far = box(1, 1);
    root.updateMatrixWorld(true);
    const cull = new HatchCull(), seen = () => [under, far].map((m) => m.layers.isEnabled(0));
    cull.update(new Vector3(6, up, 5), () => [root]);
    expect(seen()).toEqual([true, false]);
    cull.off();
    expect(seen()).toEqual([true, true]);
  });
});

import { InstancedMesh, Mesh, Points, type ShaderMaterial, type Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FIRE, FOG, LIGHTS, PLACEMENTS } from '../../src/config';
import { MODELS } from '../../src/core/assetManifest';
import { Fire } from '../../src/world/Fire';
import { Lamps } from '../../src/world/Lamps';

describe('a kandalló tüze', () => {
  it('térbeli láng, parázsló fahasábok, parázságy és szikrák, mind a tűztéren belül', () => {
    const fire = new Fire(), { x, z } = PLACEMENTS.fireplace, [width, , depth] = MODELS.fireplace.size;
    for (const name of ['flames', 'logs', 'sparks']) {
      const part = fire.object.getObjectByName(name) as Mesh | Points;
      expect(part, name).toBeDefined();
      part.updateMatrixWorld();
      part.geometry.computeBoundingBox();
      const box = part.geometry.boundingBox!.clone().applyMatrix4(part.matrixWorld);
      expect(box.min.x, name).toBeGreaterThan(x - depth / 2);
      expect(box.max.x, name).toBeLessThan(x + depth / 2);
      expect(Math.max(box.max.z - z, z - box.min.z), name).toBeLessThan(width * 0.3);
      expect(box.max.y, name).toBeLessThan(0.75);
    }
  });
  it('csökkentett villódzásnál a láng, a parázs és a szikra is lassú', () => {
    const calm = new Fire(), normal = new Fire();
    calm.steady = true;
    for (const f of [calm, normal]) for (let i = 0; i < 60; i++) f.update(1 / 60, false);
    for (const name of ['flames', 'logs', 'sparks']) {
      const time = (f: Fire) => ((f.object.getObjectByName(name) as Mesh).material as ShaderMaterial).uniforms['time']!.value as number;
      expect(time(calm), name).toBeCloseTo(time(normal) * FIRE.calmSpeed);
    }
  });
});

it('a füstben látszó fénykúp az étkezőlámpa kapcsolóját követi', () => {
  const lamps = new Lamps(), shaft = lamps.object.getObjectByName('shaft') as Mesh;
  expect(shaft).not.toBeInstanceOf(InstancedMesh);
  expect((shaft.position as Vector3).x).toBe(LIGHTS.lamp.x);
  expect(FOG.shaft.length).toBeLessThan(LIGHTS.lamp.y);
  lamps.show(new Set());
  expect(shaft.visible).toBe(false);
  lamps.show(new Set([LIGHTS.lamp.room]));
  expect(shaft.visible).toBe(true);
});

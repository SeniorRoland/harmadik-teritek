import { Box3, Mesh, type MeshStandardMaterial, Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { CHAPTER2, CHARACTER, FIRE, FOOTPRINTS, HOUSE, LIGHTMAP, QUALITY_PROBE, YARD } from '../../src/config';
import { pickQuality, QualityProbe } from '../../src/render/quality';
import { Fire, flicker } from '../../src/world/Fire';
import { arrivalPrints, WalkPrints } from '../../src/world/Footprints';
import { packCharts } from '../../src/world/lightmapUv';
import { createShell } from '../../src/world/Shell';
import { Surfaces } from '../../src/world/surfaces';
import { World } from '../../src/world/World';
import { groundUv } from '../../src/world/Yard';

describe('fénytérkép', () => {
  it('a foltok nem fedik egymást, és beleférnek a képbe', () => {
    const sizes = Array.from({ length: 60 }, (_, i) => [0.2 + (i % 7), 0.1 + (i % 4)] as const);
    const { scale, charts } = packCharts(sizes, 1024, 4);
    expect(scale).toBeGreaterThan(10);
    charts.forEach((a, i) => {
      const w = sizes[i]![0] * scale, h = sizes[i]![1] * scale;
      expect(a.x >= 4 && a.y >= 4 && a.x + w <= 1020 && a.y + h <= 1020).toBe(true);
      charts.slice(i + 1).forEach((b, k) => {
        const bw = sizes[i + 1 + k]![0] * scale, bh = sizes[i + 1 + k]![1] * scale;
        expect(a.x + w + 4 <= b.x + 1e-6 || b.x + bw + 4 <= a.x + 1e-6 || a.y + h + 4 <= b.y + 1e-6 || b.y + bh + 4 <= a.y + 1e-6).toBe(true);
      });
    });
  });
  it('a ház minden csúcsának van helye a fénytérképen, legalább 40 képpont/m felbontással', () => {
    const shell = createShell(new Surfaces());
    let min = 1, max = 0;
    for (const mesh of shell.meshes) {
      const uv = mesh.geometry.getAttribute('uv1');
      expect(uv.count).toBe(mesh.geometry.getAttribute('position').count);
      for (let i = 0; i < uv.count; i++) { min = Math.min(min, uv.getX(i), uv.getY(i)); max = Math.max(max, uv.getX(i), uv.getY(i)); }
    }
    expect(min).toBeGreaterThan(0);
    expect(max).toBeLessThan(1);
    expect(shell.texelsPerMetre).toBeGreaterThan(40);
    expect(LIGHTMAP.size).toBe(2048);
  });
});

it('a tűz fénye legfeljebb ±15%-ot ingadozik, és tényleg mozog', () => {
  const v = Array.from({ length: 2000 }, (_, i) => flicker(i / 60));
  expect(Math.min(...v)).toBeGreaterThanOrEqual(1 - FIRE.flicker);
  expect(Math.max(...v)).toBeLessThanOrEqual(1 + FIRE.flicker);
  expect(Math.max(...v) - Math.min(...v)).toBeGreaterThan(FIRE.flicker);
});

describe('lábnyomok', () => {
  it('az érkező nyomok csak befelé mutatnak, bal–jobb váltással, 0,7 m-enként', () => {
    const prints = arrivalPrints();
    expect(prints.length).toBeGreaterThan(20);
    prints.forEach((p, i) => {
      expect(Math.abs(p.yaw)).toBeLessThan(0.2);
      expect(p.z).toBeGreaterThan(HOUSE.depth);
      if (i === 0) return;
      const q = prints[i - 1]!;
      expect(q.z - p.z).toBeCloseTo(YARD.footprintStride);
      expect(p.side).toBe(-q.side);
    });
  });
  it('Dani nyoma kisebb, csak havon marad, és 400 után a legrégebbi tűnik el', () => {
    expect(FOOTPRINTS.soles.dani.size[0]).toBeLessThan(FOOTPRINTS.soles.marci.size[0]);
    const prints = new WalkPrints('dani');
    const walk = (x: number, z: number, d: number) => prints.update(x, z, d / 0.7);
    walk(6, 20, 0);
    for (let i = 1; i <= 10; i++) walk(6, 20 - i * 0.35, i * 0.35);
    expect(prints.count).toBe(5);
    for (let i = 1; i <= 10; i++) walk(6, 7 - i * 0.1, 3.5 + i * 0.35);
    expect(prints.count).toBe(5);
    for (let i = 1; i <= 1000; i++) walk(i % 2 ? 10 : 10.5, 15, 7 + i * 0.7);
    expect(prints.count).toBe(YARD.maxPlayerPrints);
  });
  it('mindenkinek saját talpa van: a mintája és a mérete is más', () => {
    const soles = Object.values(FOOTPRINTS.soles);
    expect(new Set(soles.map((s) => s.texture)).size).toBe(soles.length);
    expect(new Set(soles.map((s) => s.size[0])).size).toBe(soles.length);
    const files = Object.keys(import.meta.glob('../../public/textures/footprint*.webp'));
    for (const { texture } of soles) for (const kind of ['color', 'normal']) expect(files).toContain(`../../public/textures/${texture}_${kind}.webp`);
  });
  it('Marci bácsi nyoma a kaputól az ajtóig tart, bent nincs', () => {
    const boots = new WalkPrints('marci'), path = CHAPTER2.fromGate;
    const length = path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - path[i]!.x, p.z - path[i]!.z), 0);
    boots.trail(CHAPTER2.fromGate, CHARACTER.stride);
    const arrived = boots.count;
    expect(arrived).toBeGreaterThan((length - 1.5) / CHARACTER.stride);
    expect(arrived).toBeLessThan((length + 1.5) / CHARACTER.stride);
    boots.trail(CHAPTER2.toPost, CHARACTER.stride);
    expect(boots.count).toBe(arrived);
    boots.trail(CHAPTER2.toYard, CHARACTER.stride);
    expect(boots.count).toBeGreaterThan(arrived);
    boots.clear();
    expect(boots.count).toBe(0);
  });
});

it('minőség a mért képkockaidőből', () => {
  expect([pickQuality(8), pickQuality(17), pickQuality(30)]).toEqual(['high', 'medium', 'low']);
});

describe('kezdeti mérés', () => {
  it('a késleltetés után, a mérési idő végén egyszer választ', () => {
    const got: string[] = [];
    const probe = new QualityProbe((q) => got.push(q));
    const run = (seconds: number, frame: number) => { for (let t = 0; t < seconds; t += frame) probe.update(frame); };
    run(QUALITY_PROBE.delay - 0.5, 0.1); // a betöltés utáni akadozás nem számít
    expect(got).toEqual([]);
    run(QUALITY_PROBE.duration + 1, 0.016);
    expect(got).toEqual(['medium']);
    run(10, 0.05);
    expect(got).toEqual(['medium']);
  });
});

describe('világ', () => {
  const world = new World();
  it('a tárgyak anyaga a saját helyiségük tükröződését kapja', () => {
    const glow = new Texture();
    world.setEnvironment('pantry', glow);
    const lit: string[] = [];
    world.props.object.traverse((o) => {
      if (o instanceof Mesh && (o.material as MeshStandardMaterial).envMap === glow) lit.push(o.name);
    });
    expect(lit).toContain('prop:pantryShelf');
    expect(lit).not.toContain('prop:stove');
  });
  it('a hó ott sem marad ki a fénytérképről, ahol a játékos járhat', () => {
    const [u, v] = groundUv(YARD.bounds.x0, YARD.bounds.z0), [u2, v2] = groundUv(YARD.bounds.x1, YARD.bounds.z1);
    for (const n of [u, v, u2, v2]) { expect(n).toBeGreaterThan(0); expect(n).toBeLessThan(1); }
    expect(u2).toBeGreaterThan(u);
    expect(v).toBeGreaterThan(v2);
  });
  it('a tető az egész házat befedi, a falak fölött', () => {
    const b = new Box3().setFromObject(world.object.getObjectByName('roof')!);
    expect(b.min.x).toBeLessThan(0); expect(b.max.x).toBeGreaterThan(HOUSE.width);
    expect(b.min.z).toBeLessThan(0); expect(b.max.z).toBeGreaterThan(HOUSE.depth);
    expect(b.max.y).toBeGreaterThan(HOUSE.ceiling + 1);
  });
  it('az utójátékban felfénylik a nappali ablaka', () => {
    const fire = new Fire();
    fire.update(1, false);
    expect(fire.reflectionOpacity).toBe(0);
    for (let i = 0; i < 100; i++) fire.update(0.1, true);
    expect(fire.reflectionOpacity).toBeGreaterThan(0.1);
  });
});

it('a tűz fénye fél méterrel a fal mögött már sehol sem szivárog át', () => {
  const { shadow, distance } = new Fire().light, { near } = shadow.camera;
  // Az árnyéktérkép mélysége közelítőleg 1 − near / távolság; ennek a különbségnek kell a tűrésnél nagyobbnak lennie.
  for (let d = 1; d <= distance / 2 + 1; d += 0.5) expect(near * (1 / d - 1 / (d + 0.5)), `${d} m`).toBeGreaterThan(-shadow.bias);
});
it('a kapcsolókra is esik árnyék', () => {
  new World().switches.object.traverse((o) => { if (o instanceof Mesh) expect(o.receiveShadow).toBe(true); });
});

import { describe, expect, it } from 'vitest';
import { BODY, FOOTPRINTS, PLAYER } from '../../src/config';
import { Gait, type Motion } from '../../src/player/gait';

const DT = 1 / 60;
function walker(yaw = 0) {
  const gait = new Gait(), m: Motion = { x: 0, z: 0, vx: 0, vz: 0, strides: 0, strideLength: PLAYER.strideLength, yaw, dt: DT };
  const go = (vx: number, vz: number, seconds: number, each: () => void = () => {}) => {
    m.vx = vx; m.vz = vz;
    m.strideLength = Math.hypot(vx, vz) > PLAYER.walkSpeed + 0.1 ? PLAYER.fastStrideLength : PLAYER.strideLength;
    for (let i = 0; i < seconds * 60; i++) {
      m.x += vx * DT; m.z += vz * DT;
      m.strides += Math.hypot(vx, vz) * DT / m.strideLength;
      gait.update(m);
      each();
    }
  };
  gait.update(m);
  return { gait, m, go };
}
const W = PLAYER.walkSpeed, F = PLAYER.fastSpeed;

describe('Dani lépései', () => {
  it('állva a két talp egymás mellett, a test alatt van', () => {
    const { gait, go } = walker();
    go(0, 0, 1);
    expect(gait.feet.map((f) => f.x)).toEqual([FOOTPRINTS.spread, -FOOTPRINTS.spread]);
    expect(gait.feet.every((f) => f.lift === 0 && Math.abs(f.z - BODY.back) < 1e-6)).toBe(true);
  });
  it.each([['előre', 0, -W], ['gyorsan', 0, -F], ['hátra', 0, W], ['oldalra', W, 0], ['átlósan', W * 0.7, -W * 0.7]])('%s: a talajon lévő talp nem csúszik, és egyik láb sem marad le', (_, vx, vz) => {
    const { gait, m, go } = walker();
    go(vx, vz, 1);
    let was = gait.feet.map((f) => ({ ...f })), lifted = 0, far = 0;
    go(vx, vz, 4, () => {
      gait.feet.forEach((f, i) => {
        const w = was[i]!;
        if (f.mode === 'planted' && w.mode === 'planted') expect(Math.hypot(f.x - w.x, f.z - w.z)).toBeLessThan(1e-9);
        expect(f.lift).toBeGreaterThanOrEqual(0);
        lifted = Math.max(lifted, f.lift);
        far = Math.max(far, Math.hypot(f.x - m.x, f.z - m.z));
      });
      // Séta közben mindig van támasztó láb.
      if (Math.hypot(vx, vz) <= W) expect(gait.feet.some((f) => f.mode === 'planted')).toBe(true);
      was = gait.feet.map((f) => ({ ...f }));
    });
    expect(lifted).toBeGreaterThan(0.05);
    expect(far).toBeLessThan(0.75);
  });
  it('a lépés hangjánál a megfelelő láb áll a test alatt, mint a lábnyomoknál', () => {
    const { gait, m, go } = walker();
    let step = 0;
    go(0, -W, 5, () => {
      if (Math.floor(m.strides) === step) return;
      step = Math.floor(m.strides);
      if (step < 3) return;
      const foot = gait.feet.find((f) => f.side === (step % 2 === 0 ? 1 : -1))!;
      expect(foot.mode).toBe('planted');
      expect(Math.abs(foot.z - m.z - BODY.back)).toBeLessThan(0.06);
    });
    expect(step).toBeGreaterThan(8);
  });
  it('megállás után mindkét talp leér, a test alá', () => {
    const { gait, m, go } = walker();
    go(0, -W, 1.37);
    go(0, 0, 1.5);
    for (const f of gait.feet) {
      expect(f).toMatchObject({ mode: 'planted', lift: 0 });
      expect(Math.hypot(f.x - m.x, f.z - m.z)).toBeLessThan(0.3);
    }
  });
  it('helyben fordulva átlép, egyszerre csak az egyik lábbal', () => {
    const { gait, m, go } = walker();
    m.yaw = Math.PI / 2;
    go(0, 0, 2, () => expect(gait.feet.filter((f) => f.mode !== 'planted').length).toBeLessThan(2));
    for (const f of gait.feet) expect(Math.abs(f.yaw - Math.PI / 2)).toBeLessThan(BODY.stepWhen.turn);
  });
  it('áthelyezés után azonnal ott áll', () => {
    const { gait, m, go } = walker();
    m.x = 8; m.z = 20;
    go(0, 0, DT);
    expect(gait.feet.every((f) => Math.hypot(f.x - 8, f.z - 20) < 0.2 && f.lift === 0)).toBe(true);
  });
});

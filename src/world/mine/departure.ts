import { CHAPTER4 } from '../../config';
import type { Point } from '../characters/walk';
import { mineRoad } from './plan';

const { depart: D } = CHAPTER4, SAMPLES = 48;

/** A hókotró útja a bányaudvarról: ívben kitolat a kapu elé, majd a kapun át az erdei úton megy el. */
export function departure(): { back: Point[]; on: Point[] } {
  const [a, b, c, d] = D.back, back: Point[] = [], on: Point[] = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES, u = 1 - t, mix = (k: 0 | 1) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k];
    back.push({ x: mix(0), z: mix(1) });
  }
  for (let x: number = d[0]; x > D.to; x -= D.step) on.push({ x, z: mineRoad(x) });
  return { back, on };
}

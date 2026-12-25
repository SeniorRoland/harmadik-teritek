import { BoxGeometry, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/config';
import { CapsuleCollider } from '../../src/player/CapsuleCollider';
import { headBobOffset } from '../../src/player/HeadBob';
import { PlayerController } from '../../src/player/PlayerController';

const RUN = { forward: 1, right: 0, fast: true, crouch: false };
const block = (height: number) => new CapsuleCollider(new BoxGeometry(4, height, 2).translate(0, height / 2, -3));
const ground = () => new CapsuleCollider(new BoxGeometry(20, 1, 20).translate(0, -0.5, 0));

describe('lépcsőzés', () => {
  const climb = (height: number) => {
    const p = new PlayerController([ground(), block(height)]);
    p.teleport(0, 0);
    for (let i = 0; i < 60; i++) p.step(1 / 60, RUN, 0);
    return p.position;
  };
  it('0,25 m-re fellép', () => expect(climb(PLAYER.stepHeight).y).toBeCloseTo(PLAYER.stepHeight));
  it('0,30 m-re nem', () => {
    const p = climb(0.3);
    expect(p.y).toBeCloseTo(0);
    expect(p.z).toBeGreaterThan(-2);
  });
});

it('az átfedést vízszintesen, a legrövidebb úton oldja fel', () => {
  const c = block(2);
  const p = new Vector3(0, 0, -1.9);
  expect(c.overlaps(p)).toBe(true);
  c.resolve(p);
  expect(p.x).toBeCloseTo(0);
  expect(p.y).toBe(0);
  expect(p.z).toBeCloseTo(-2 + PLAYER.capsuleRadius, 2);
  expect(c.overlaps(p)).toBe(false);
});

it('a fejmozgás legfeljebb 1,5 cm, és állva nulla', () => {
  let max = 0;
  for (let d = 0; d < 3; d += 0.01) max = Math.max(max, Math.abs(headBobOffset(d, PLAYER.walkSpeed)));
  expect(max).toBeGreaterThan(0.014);
  expect(max).toBeLessThanOrEqual(PLAYER.headBob);
  expect(headBobOffset(0.3, 0)).toBeCloseTo(0);
});

import { MathUtils } from 'three';
import { ATTIC, LADDER as L, PLAYER } from '../config';

const { lerp, smoothstep, degToRad } = MathUtils;

/** Hol van és merre néz Dani szeme a létrán. `h`: 0 a létra alján, 1 a padlás deszkáin; `up`: felfelé tart. */
export function climbPath(h: number, up: boolean, camera: { x: number; y: number; z: number }, pose: { yaw: number; pitch: number }): void {
  const { from, to, aside, bob, steps, look } = L.climb, side = smoothstep(h, aside, 1), [low, high] = up ? look.up : look.down;
  camera.x = lerp(L.foot.x, L.top.x, side);
  camera.y = PLAYER.eyeHeight + ATTIC.rise * h + bob * Math.sin(h * steps * Math.PI * 2);
  camera.z = lerp(lerp(from, to, h), L.top.z, side);
  pose.yaw = degToRad(L.top.yawDeg) * side;
  pose.pitch = degToRad(lerp(low, high, h)) * (up ? 1 - side : 1);
}

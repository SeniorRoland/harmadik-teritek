import { PLAYER } from '../config';

/** A kamera függőleges kitérése a megtett út és a sebesség alapján, méterben. */
export function headBobOffset(distance: number, speed: number): number {
  const strength = Math.min(1, speed / PLAYER.walkSpeed);
  return PLAYER.headBob * strength * Math.sin((distance / PLAYER.strideLength) * Math.PI * 2);
}

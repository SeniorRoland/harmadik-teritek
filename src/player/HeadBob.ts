import { PLAYER } from '../config';

/** A kamera függőleges kitérése a megtett lépések és a sebesség alapján, méterben. */
export function headBobOffset(strides: number, speed: number): number {
  const strength = Math.min(1, speed / PLAYER.walkSpeed);
  return PLAYER.headBob * strength * Math.sin(strides * Math.PI * 2);
}

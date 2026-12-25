import type { ClueId } from '../src/story/types';

/** Ahonnan a játékos a nyomot megnézi: hol áll, és melyik pontra céloz. A `yardSnow` helyhez kötött, nem célozható. */
export const CLUE_POSES: Record<Exclude<ClueId, 'yardSnow'>, { stand: [x: number, z: number]; aim: [x: number, y: number, z: number] }> = {
  footprints: { stand: [6, 22], aim: [6, -0.34, 21.2] },
  table: { stand: [3.5, 6.0], aim: [3.15, 0.88, 5.0] },
  thirdPlate: { stand: [3.3, 6.0], aim: [2.6, 0.84, 5.28] },
  chair: { stand: [1.9, 6.2], aim: [1.2, 0.3, 5.3] },
  photo: { stand: [1.75, 6.5], aim: [1.55, 0.01, 5.75] },
  coat: { stand: [6, 5.2], aim: [6.85, 1.7, 5.2] },
  backDoor: { stand: [7, 1.2], aim: [7, 1.2, 0] },
  cellarHook: { stand: [4.2, 1.2], aim: [4.85, 1.5, 0.6] },
  familyPhoto: { stand: [3.9, 8.0], aim: [4.93, 1.55, 8.0] },
};

export function lookAt(eye: readonly [number, number, number], aim: readonly [number, number, number]): { yaw: number; pitch: number } {
  const dx = aim[0] - eye[0], dy = aim[1] - eye[1], dz = aim[2] - eye[2];
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

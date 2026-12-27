import { CHAPTER2, CHARACTER as C } from '../../config';

export interface Point { x: number; z: number }
/** Egy álló vagy járó alak helye. A `yaw` 0 értéke +Z felé néz. */
export interface Walk { x: number; z: number; yaw: number; speed: number; /** A hátralévő pontok. */ path: Point[]; /** A fordulás sebessége, 0..1. */ turning: number; /** A séta sebessége, ha eltér a szokásostól. */ pace?: number; /** Ennyiszer gyorsabban indul és fordul a szokásosnál. */ haste?: number }

export const createWalk = (x: number, z: number, yaw: number): Walk => ({ x, z, yaw, speed: 0, path: [], turning: 0 });
/** A legrövidebb elfordulás, −π…π. */
export const turnBetween = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
export const yawTo = (from: Point, to: Point): number => Math.atan2(to.x - from.x, to.z - from.z);

function turnTo(w: Walk, yaw: number, dt: number): number {
  const gap = turnBetween(w.yaw, yaw), step = C.turnSpeed * (w.haste ?? 1) * dt;
  w.yaw += Math.max(-step, Math.min(step, gap));
  return Math.abs(gap) - step;
}

/**
 * Egy lépés az úton. Ha valaki az útjában áll, megáll, és megvárja. `face`: álló helyzetben efelé fordul.
 * A nagy fordulót helyben teszi meg, a kicsit menet közben.
 */
export function stepWalk(w: Walk, dt: number, other: Point, face?: Point): void {
  const next = w.path[0], pace = w.pace ?? C.speed, acceleration = C.acceleration * (w.haste ?? 1);
  if (!next) {
    w.speed = Math.max(0, w.speed - acceleration * dt);
    const far = face ? Math.abs(turnBetween(w.yaw, yawTo(w, face))) : 0;
    // Kis eltérésnél csak a fejét fordítja oda.
    const turn = far > C.faceAngle || (w.turning > 0 && far > C.faceDone);
    if (turn) turnTo(w, yawTo(w, face!), dt);
    w.turning = turn ? 1 : 0;
    return;
  }
  const heading = yawTo(w, next), rest = turnTo(w, heading, dt), distance = Math.hypot(next.x - w.x, next.z - w.z);
  const ox = other.x - w.x, oz = other.z - w.z, ahead = ox * Math.sin(heading) + oz * Math.cos(heading), aside = Math.abs(ox * Math.cos(heading) - oz * Math.sin(heading));
  const blocked = ahead > 0 && ahead < C.stopAhead && aside < C.stopAside && ahead < distance + C.radius;
  // Az utolsó pontnál lassít, a közbensőn átmegy.
  const last = w.path.length === 1, target = blocked || rest > C.walkAngle ? 0 : last ? Math.min(pace, Math.sqrt(2 * acceleration * distance)) : pace;
  w.turning = rest > C.walkAngle ? 1 : 0;
  w.speed += Math.max(-acceleration * dt, Math.min(acceleration * dt, target - w.speed));
  const step = Math.min(distance, w.speed * dt);
  w.x += ((next.x - w.x) / (distance || 1)) * step;
  w.z += ((next.z - w.z) / (distance || 1)) * step;
  if (distance - step < C.arrive) w.path.shift();
}

/** Átmegy-e hamarosan ezen az ajtón: közel van, előtte, és az útja a túloldalán folytatódik. */
export function doorInWay(w: Walk, door: Point): boolean {
  let from: Point = w;
  for (const to of w.path) {
    const length = Math.hypot(to.x - from.x, to.z - from.z) || 1, dx = (to.x - from.x) / length, dz = (to.z - from.z) / length;
    const along = (door.x - from.x) * dx + (door.z - from.z) * dz, aside = Math.abs((door.x - from.x) * dz - (door.z - from.z) * dx);
    if (along > 0 && along < length && aside < CHAPTER2.doorAside) return Math.hypot(door.x - w.x, door.z - w.z) < CHAPTER2.doorReach;
    if (Math.hypot(to.x - w.x, to.z - w.z) > CHAPTER2.doorReach) return false;
    from = to;
  }
  return false;
}

export interface Gaze { yaw: number; pitch: number }
/** Merre fordul a fej: a törzshöz mérve, a nyak határain belül. Túl közel kerülő szemtől elfordul. */
export function gazeAt(yaw: number, eye: { x: number; y: number; z: number }, at: { x: number; y: number; z: number }, out: Gaze): Gaze {
  const flat = Math.hypot(at.x - eye.x, at.z - eye.z), side = turnBetween(yaw, yawTo(eye, at));
  if (flat < C.tooClose) { out.yaw = side > 0 ? -C.avoidYaw : C.avoidYaw; out.pitch = C.avoidPitch; return out; }
  // Aki mögötte áll, azt nem követi: inkább előrenéz.
  const reach = Math.abs(side) > C.gazeGiveUp ? 0 : 1;
  out.yaw = Math.max(-C.gazeYaw, Math.min(C.gazeYaw, side)) * reach;
  out.pitch = Math.max(-C.gazePitch, Math.min(C.gazePitch, Math.atan2(at.y - eye.y, flat))) * reach;
  return out;
}

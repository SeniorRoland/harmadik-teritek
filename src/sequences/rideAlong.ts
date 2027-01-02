import { MathUtils } from 'three';
import { GABOR as G, GROUND, PLOW } from '../config';
import type { Ride } from '../world/characters/Character';
import type { Figure } from '../world/characters/loadFigure';
import type { Plow } from '../world/Plow';

/** Az autóval együtt mozog: az ülésen, a műszerfal fényében. `out`: a kiszállás ideje (0: ül), `turn`: ennyivel áll el az autó irányától. */
export function rideAlong(who: Figure, plow: Plow, ride: Ride, out: number, turn: number): void {
  const d = PLOW.dash, face = plow.place(d);
  ride.x = plow.x; ride.z = plow.z;
  ride.yaw = plow.yaw + turn;
  ride.time = out;
  who.glow.at.set(face.x, GROUND.level + d.y, face.z);
  who.glow.color.set(d.color);
  who.glow.level = MathUtils.lerp(d.driving, d.open, plow.opened);
  who.dim = G.cabin;
  who.sit(ride);
}

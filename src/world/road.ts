import { PROLOGUE } from '../config';

const { stop, road } = PROLOGUE;
const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

/** Az erdei út közepének Z helye: kanyarog, az elakadás előtt kiegyenesedik. */
export function roadCenter(x: number): number {
  const d = stop.x - road.straight - x;
  if (d <= 0) return stop.z;
  let bend = 0;
  for (const [size, length] of road.bends) bend += size * Math.sin(d / length);
  return stop.z + bend * smooth(d / road.ease);
}

/** Az út iránya: ennyit fordul az autó Y körül a +X iránytól. */
export const roadYaw = (x: number): number => -Math.atan(roadCenter(x + 0.5) - roadCenter(x - 0.5));

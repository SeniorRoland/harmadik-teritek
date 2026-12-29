import { COAL_PRINTS, FIGURES, HUNTER } from '../config';
import type { Floor } from '../world/characters/navigate';
import type { CoalPrints, WalkPrints } from '../world/Footprints';

/** Az álarcos első lépései: a pinceajtó küszöbétől odáig, ahol megjelenik. */
export function startTrail(prints: WalkPrints): void {
  prints.clear();
  prints.trail([COAL_PRINTS.from, HUNTER.at.cellar], FIGURES.masked.stride);
}

/** Betöltéskor, ha már járt itt: a szokásos körútja nyomai, a pinceajtótól vissza a pinceajtóig. */
export function retrace(prints: CoalPrints, floor: Floor): void {
  const { at: { cellar }, route } = HUNTER, path: { x: number; z: number }[] = [COAL_PRINTS.from, cellar];
  for (const to of [...route.map((s) => s.at), cellar]) path.push(...floor.route(path.at(-1)!, to));
  prints.clear();
  prints.trail([...path, COAL_PRINTS.from], FIGURES.masked.stride);
  prints.stand('coalGirl');
  prints.stand('coalFront');
}

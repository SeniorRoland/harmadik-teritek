/** Egy sor magassága a térközével együtt; a `withPrevious` sor nem válhat el az előzőtől. */
export interface PageItem { height: number; withPrevious?: boolean }

/** Oldalakra osztja a sorokat: melyik sor hányadik oldalon van. Ami egymagában sem fér ki, külön oldalt kap. */
export function paginate(items: readonly PageItem[], room: number): number[] {
  const pages: number[] = [];
  let page = 0, used = 0;
  for (let i = 0; i < items.length;) {
    // Az együtt maradó sorok egyetlen tömbként kerülnek az oldalra.
    let end = i + 1, height = items[i]!.height;
    while (items[end]?.withPrevious) height += items[end++]!.height;
    if (used > 0 && used + height > room) { page++; used = 0; }
    used += height;
    for (; i < end; i++) pages.push(page);
  }
  return pages;
}

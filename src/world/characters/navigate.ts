import { DOOR, DOORS, HOUSE, HUNTER, LADDER } from '../../config';
import type { Ground } from '../../story/chapter3/hunter';
import { decorSolids } from '../decor/layout';
import { furnitureBoxes } from '../Furniture';
import { type Box, houseLayout } from '../layout';
import { propBoxes, rightedChairBox, showerBox } from '../propLayout';
import type { Point } from './walk';

const G = HUNTER.grid, SHOWER = showerBox();
const SIDES = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]] as const;

/** A kitárt ajtólap helye: ott akkor sem lehet járni, ha épp csukva van. */
function openLeaf(d: (typeof DOORS)[number]): Box {
  const along = d.hinge === 'min' ? -1 : 1, t = DOOR.thickness / 2, reach = d.swing * d.width, inset = (d.inset ?? 0) * d.swing;
  const span = (at: number) => (reach > 0 ? [at + inset, at + inset + reach] as const : [at + inset + reach, at + inset] as const);
  const pivot = (d.wall === 'x' ? d.x : d.z) + along * (d.width / 2 - t), [a, b] = span(d.wall === 'x' ? d.z : d.x);
  return d.wall === 'x' ? { x0: pivot - t, x1: pivot + t, z0: a, z1: b, y0: 0, y1: d.height } : { x0: a, x1: b, z0: pivot - t, z1: pivot + t, y0: 0, y1: d.height };
}

/** A rács köze, a test sugara, és ennyi helyet hagy szívesen; ennél szűkebb helyen `narrow`-szor hosszabbnak számít az út. */
export interface GridScale { cell: number; radius: number; room: number; narrow: number }

/** Alaprajz rácson: hol fér el egy ember, és merre juthat el. */
export class Grid {
  private readonly w: number;
  private readonly d: number;
  /** Cellánként a legközelebbi akadály távolsága, a test sugarával csökkentve; negatív: nem fér el. */
  private readonly gap: Float32Array;
  private readonly cost: Float32Array;
  private readonly from: Int32Array;
  private readonly mark: Int32Array;
  private readonly queue: Int32Array;
  private round = 0;
  /** Kupac: a bejárandó cellák és a becsült útjuk. */
  private readonly heap: number[] = [];
  private readonly keys: number[] = [];

  /** Ahová a `start` helyről csak akadályon át vezetne út, oda nem is számol. */
  constructor(private readonly area: { x0: number; x1: number; z0: number; z1: number }, boxes: readonly Omit<Box, 'y0' | 'y1'>[], private readonly scale: GridScale, start: Point) {
    const w = this.w = Math.round((area.x1 - area.x0) / scale.cell), d = this.d = Math.round((area.z1 - area.z0) / scale.cell), n = w * d;
    this.gap = new Float32Array(n).fill(Infinity);
    this.cost = new Float32Array(n);
    this.from = new Int32Array(n);
    this.mark = new Int32Array(n);
    this.queue = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      const { x, z } = this.point(i);
      for (const b of boxes) this.gap[i] = Math.min(this.gap[i]!, Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)) - scale.radius);
    }
    const reached = new Uint8Array(n);
    this.flood(this.nearest(start), (i) => { reached[i] = 1; return false; });
    for (let i = 0; i < n; i++) if (!reached[i]) this.gap[i] = -1;
  }

  protected point(i: number): Point { const { area, w, scale: { cell } } = this; return { x: area.x0 + ((i % w) + 0.5) * cell, z: area.z0 + (Math.floor(i / w) + 0.5) * cell }; }

  protected nearest({ x, z }: Point): number {
    const { area, w: W, d: D, scale: { cell } } = this;
    const cx = Math.max(0, Math.min(W - 1, Math.floor((x - area.x0) / cell))), cz = Math.max(0, Math.min(D - 1, Math.floor((z - area.z0) / cell)));
    if (this.gap[cz * W + cx]! >= 0) return cz * W + cx;
    let best = -1, least = Infinity;
    for (let i = 0; i < this.gap.length; i++) {
      if (this.gap[i]! < 0) continue;
      const d = ((i % W) - cx) ** 2 + (Math.floor(i / W) - cz) ** 2;
      if (d < least) { least = d; best = i; }
    }
    return best;
  }

  /** Bejárja az elérhető cellákat, amíg a `visit` igazat nem ad. `beside`: ahová nem léphet. */
  protected flood(start: number, visit: (i: number) => boolean, beside?: Point & { body: number }): boolean {
    const { queue, mark, gap, w: W } = this, round = ++this.round;
    let head = 0, tail = 0;
    queue[tail++] = start;
    mark[start] = round;
    while (head < tail) {
      const i = queue[head++]!, x = i % W;
      if (visit(i)) return true;
      for (let k = 0; k < 4; k++) {
        const [dx, dz] = SIDES[k]!, nx = x + dx, n = i + dx + dz * W;
        if (nx < 0 || nx >= W || n < 0 || n >= gap.length || mark[n] === round || gap[n]! < 0) continue;
        if (beside) { const at = this.point(n); if (Math.hypot(at.x - beside.x, at.z - beside.z) < beside.body) continue; }
        mark[n] = round;
        queue[tail++] = n;
      }
    }
    return false;
  }

  /** Egyenesen végigmehet-e a két pont között. */
  clear(a: Point, b: Point, room = 0): boolean {
    const { area, w: W, d: D, scale: { cell } } = this, steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (cell / 2));
    for (let k = 0; k <= steps; k++) {
      const t = steps ? k / steps : 0, x = Math.floor((a.x + (b.x - a.x) * t - area.x0) / cell), z = Math.floor((a.z + (b.z - a.z) * t - area.z0) / cell);
      if (x < 0 || x >= W || z < 0 || z >= D || this.gap[z * W + x]! < room) return false;
    }
    return true;
  }

  route(from: Point, to: Point): Point[] {
    const { cost, gap, mark, w: W, scale: G } = this, start = this.nearest(from), end = this.nearest(to), ex = end % W, ez = Math.floor(end / W), round = ++this.round;
    const guess = (i: number) => Math.hypot((i % W) - ex, Math.floor(i / W) - ez);
    this.heap.length = this.keys.length = 0;
    cost[start] = 0;
    mark[start] = round;
    this.from[start] = -1;
    this.push(start, guess(start));
    while (this.heap.length) {
      const i = this.pop(), x = i % W;
      if (i === end) break;
      for (const [dx, dz, length] of SIDES) {
        const nx = x + dx, n = i + dx + dz * W;
        if (nx < 0 || nx >= W || n < 0 || n >= gap.length || gap[n]! < 0) continue;
        const next = cost[i]! + length * (gap[n]! < G.room - G.radius ? G.narrow : 1);
        if (mark[n] === round && next >= cost[n]! - 1e-4) continue;
        mark[n] = round;
        cost[n] = next;
        this.from[n] = i;
        this.push(n, next + guess(n));
      }
    }
    if (mark[end] !== round) return [];
    const cells: Point[] = [];
    for (let i = end; i !== -1; i = this.from[i]!) cells.push(this.point(i));
    cells.reverse();
    if (this.clear(to, to)) cells[cells.length - 1] = { x: to.x, z: to.z };
    return this.straighten(from, cells);
  }

  /** A rács lépcsőzetes útjából egyenes szakaszok. Ahol lehet, nem súrolja a falat. */
  private straighten(from: Point, cells: Point[]): Point[] {
    const out: Point[] = [], G = this.scale, open = (a: Point, b: Point, room: number) => this.clear(a, b, room);
    let at = from, i = 0;
    while (i < cells.length) {
      let k = i;
      for (let n = i + 1; n < cells.length; n++) if (open(at, cells[n]!, (G.room - G.radius) / 2)) k = n;
      if (k === i) for (let n = i + 1; n < cells.length && open(at, cells[n]!, 0); n++) k = n;
      out.push(at = cells[k]!);
      i = k + 1;
    }
    return out;
  }

  private push(i: number, key: number): void {
    const { heap, keys } = this;
    let at = heap.length;
    for (; at > 0; at = (at - 1) >> 1) {
      const up = (at - 1) >> 1;
      if (keys[up]! <= key) break;
      heap[at] = heap[up]!;
      keys[at] = keys[up]!;
    }
    heap[at] = i;
    keys[at] = key;
  }

  private pop(): number {
    const { heap, keys } = this, top = heap[0]!, last = heap.pop()!, key = keys.pop()!, n = heap.length;
    if (!n) return top;
    let at = 0;
    for (let next = 1; next < n; next = 2 * at + 1) {
      if (next + 1 < n && keys[next + 1]! < keys[next]!) next++;
      if (keys[next]! >= key) break;
      heap[at] = heap[next]!;
      keys[at] = keys[next]!;
      at = next;
    }
    heap[at] = last;
    keys[at] = key;
    return top;
  }
}

/** A ház alaprajza. A csukott ajtókon átmegy, mert kinyitja őket. */
export class Floor extends Grid implements Ground {
  constructor() {
    const h = houseLayout();
    const boxes: Box[] = [...h.walls, h.partition, SHOWER, rightedChairBox(), { ...LADDER.solid, y0: 0, y1: LADDER.solid.height }, ...propBoxes().filter((p) => p.solid).map((p) => p.box), ...furnitureBoxes().map((f) => f.box), ...decorSolids().map((d) => d.box), ...DOORS.filter((d) => d.state !== 'locked').map(openLeaf)]
      .filter((b) => b.y0 < 1.7 && b.y1 > 0.1);
    super({ x0: 0, x1: HOUSE.width, z0: 0, z1: HOUSE.depth }, boxes, G, HUNTER.at.exit);
  }

  protected override nearest({ x, z }: Point): number {
    // Aki a zuhanyzóban áll, ahhoz a nyitott oldala felől lehet odamenni, nem a fal túloldaláról.
    const inside = x > SHOWER.x0 && x < SHOWER.x1 && z > SHOWER.z0 && z < SHOWER.z1;
    return super.nearest(inside ? { x: SHOWER.x0 - G.room, z } : { x, z });
  }

  leaves(player: Point, figure: Point): boolean {
    const exit = this.nearest(HUNTER.at.exit);
    return Math.hypot(HUNTER.at.exit.x - figure.x, HUNTER.at.exit.z - figure.z) > G.body && this.flood(this.nearest(player), (i) => i === exit, { ...figure, body: G.body });
  }

  aside(player: Point, figure: Point): Point | undefined {
    // A bejárás és a próba ugyanazt a munkaterületet használja, ezért előbb összegyűjti a helyeket.
    const spots: Point[] = [];
    let seen = 0;
    this.flood(this.nearest(figure), (i) => { if (seen++ % 13 === 0) spots.push(this.point(i)); return spots.length >= G.tries; });
    return spots.find((p) => Math.hypot(p.x - player.x, p.z - player.z) > HUNTER.keep && this.leaves(player, p));
  }
}

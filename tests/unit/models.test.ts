import { Box3, BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MODELS, type ModelId } from '../../src/core/assetManifest';
import { fitModel, placeModel } from '../../src/world/fitModel';
import { propBoxes } from '../../src/world/propLayout';
import { World } from '../../src/world/World';

/** Más méretű, eltolt, beágyazott modell; az elejét a +Z felé kilógó „orr” jelzi. */
function raw(): Group {
  const inner = new Group();
  inner.scale.setScalar(0.01);
  inner.position.set(5, -2, 1);
  const body = new Mesh(new BoxGeometry(300, 200, 100), new MeshBasicMaterial());
  const nose = new Mesh(new BoxGeometry(10, 10, 50), new MeshBasicMaterial());
  nose.name = 'orr';
  nose.position.z = 75;
  inner.add(body, nose);
  return new Group().add(inner);
}
const nose = (root: Group) => root.getObjectByName('orr')!.getWorldPosition(new Vector3());
const box = (root: Group) => new Box3().setFromObject(root);

describe('modellek méretezése', () => {
  it('a megadott méretre nyúlik, az alja 0-n, a közepe az origóban', () => {
    const b = box(fitModel(raw(), [2, 1, 0.5], 0));
    expect(b.min.toArray().map((v) => +v.toFixed(4))).toEqual([-1, 0, -0.25]);
    expect(b.max.toArray().map((v) => +v.toFixed(4))).toEqual([1, 1, 0.25]);
  });
  it('a `front` a modell elejét +Z felé fordítja', () => {
    const turned = new Group().add(raw());
    turned.children[0]!.rotation.y = -Math.PI / 2; // az orr −X felé néz
    const m = fitModel(turned, [1, 1, 1], 90);
    m.updateMatrixWorld(true);
    expect(nose(m).z).toBeGreaterThan(0.3);
  });
});

describe('modellek helye', () => {
  it.each(propBoxes().filter((p) => p.model !== 'armchair').map((p, i) => [`${p.model} ${i}`, p] as const))('%s kitölti a dobozát', (_n, p) => {
    const m = placeModel(fitModel(raw(), MODELS[p.model].size, 0), p);
    const b = box(m);
    for (const [got, want] of [[b.min.x, p.box.x0], [b.max.x, p.box.x1], [b.min.y, p.box.y0], [b.max.y, p.box.y1], [b.min.z, p.box.z0], [b.max.z, p.box.z1]] as const) {
      expect(Math.abs(got - want)).toBeLessThan(1e-6);
    }
  });
  const facing = (id: ModelId, nth = 0) => {
    const p = propBoxes().filter((q) => q.model === id)[nth]!;
    const m = placeModel(fitModel(raw(), MODELS[id].size, 0), p);
    m.updateMatrixWorld(true);
    const c = box(m).getCenter(new Vector3());
    const d = nose(m).sub(c);
    const axis = (['x', 'y', 'z'] as const).reduce((a, k) => (Math.abs(d[k]) > Math.abs(d[a]) ? k : a));
    return `${d[axis] > 0 ? '+' : '-'}${axis}`;
  };
  it('a falnál álló bútorok a szobába néznek', () => {
    expect(facing('fireplace')).toBe('+x');
    expect(facing('dresser')).toBe('-x');
    expect(facing('radio')).toBe('-x');
    expect(facing('kitchenCabinet')).toBe('+z');
    expect(facing('stove')).toBe('-x');
    expect(facing('pantryShelf')).toBe('+x');
    expect(facing('wallClock')).toBe('+z');
    expect(facing('coatRack')).toBe('-x');
  });
  it('a székek az asztal felé néznek, a felborult a hátán fekszik', () => {
    expect([facing('diningChair', 0), facing('diningChair', 1), facing('diningChair', 2)]).toEqual(['+z', '-z', '+y']);
  });
});

it('a betöltött modell a szürke doboz helyére kerül, a hiányzóé megmarad', () => {
  const { props } = new World();
  const shown = () => { let n = 0; props.object.traverse((o) => { if (o.name === 'orr') n++; }); return n; };
  expect(props.placeholders()).toContain('diningChair');
  props.attach('diningChair', raw());
  // Három ma, négy 1994-ben.
  expect(shown()).toBe(7);
  expect(props.placeholders()).not.toContain('diningChair');
  expect(props.placeholders()).toContain('stove');
});

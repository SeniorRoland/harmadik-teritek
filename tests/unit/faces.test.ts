import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, Texture, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MINERS_PHOTO, SMALL_PROPS } from '../../src/config';
import { boardTags, clockHands } from '../../src/render/MinersPhoto';
import { WindowReflection } from '../../src/render/WindowReflection';
import { createMiner } from '../../src/world/faces';

/** Az átalakított mellszobor felépítése: külön fej és test, az origó a szemnél. */
function bust(name: string): Group {
  const part = (id: string, geometry: BoxGeometry | SphereGeometry, y: number) => {
    const mesh = new Mesh(geometry.translate(0, y, 0), new MeshStandardMaterial({ name: `${name}_${id}`, map: new Texture() }));
    mesh.name = id;
    return mesh;
  };
  return new Group().add(part('head', new SphereGeometry(0.12, 32, 24), 0), part('body', new BoxGeometry(0.58, 0.55, 0.3), -0.44));
}
const find = (root: Group, name: string) => root.getObjectByName(name) as Mesh<any, MeshStandardMaterial>;

describe('a két bányász', () => {
  const dani = bust('dani'), antal = bust('antal');
  const imre = createMiner(dani, antal, MINERS_PHOTO.imre), old = createMiner(antal, antal, MINERS_PHOTO.antal);

  it('Imre feje Dani arcmodelljéből készül: ugyanaz a háló és ugyanaz a bőr', () => {
    expect(find(imre, 'head').geometry).toBe(find(dani, 'head').geometry);
    expect(find(imre, 'head').material.map).toBe(find(dani, 'head').material.map);
    expect(find(old, 'head').geometry).toBe(find(antal, 'head').geometry);
  });
  it('a ruhájuk egyszínű munkakabát, nem a mai pulóver', () => {
    for (const m of [imre, old]) expect(find(m, 'body').material.map).toBeNull();
    expect(find(antal, 'body').material.map).not.toBeNull();
  });
  it('Imrének bajusza van, a szeme alatt, az arcán; Antalnak nincs', () => {
    const b = new Box3().setFromObject(find(imre, 'moustache')), c = b.getCenter(new Vector3());
    expect(c.y).toBeLessThan(-0.05);
    expect(c.y).toBeGreaterThan(-0.1);
    expect(c.z).toBeGreaterThan(0.06);
    expect(Math.abs(c.x)).toBeLessThan(0.002);
    expect(old.getObjectByName('moustache')).toBeUndefined();
  });
  it('Imre haja hosszabb, mint Danié: a sisak alól a fülére és a tarkójára lóg, de az arcát nem takarja', () => {
    const hair = find(imre, 'hair'), b = new Box3().setFromObject(hair);
    expect(b.min.y).toBeLessThan(-0.05);
    expect(b.max.z).toBeLessThan(0.02);
    expect(b.max.x - b.min.x).toBeGreaterThan(0.16);
    expect(old.getObjectByName('hair')).toBeUndefined();
  });
  it('mindkettőn lámpás sisak van, a szemük fölött', () => {
    for (const m of [imre, old]) {
      expect(new Box3().setFromObject(find(m, 'helmet')).min.y).toBeGreaterThan(0.02);
      expect(find(m, 'headlamp')).toBeDefined();
    }
  });
});

describe('a lámpakamra', () => {
  it('a bilétatáblán csak a 317-es kampó üres', () => {
    const tags = boardTags();
    expect(tags.length).toBeGreaterThan(20);
    expect(tags.filter((t) => !t.present).map((t) => t.number)).toEqual([317]);
  });
  it('a falióra 13:30-at mutat', () => {
    const { hour, minute } = clockHands();
    expect(minute).toBeCloseTo(180);
    expect(hour).toBeCloseTo(45);
  });
  it('a kép oldalaránya a kézben tartott fényképé', () => {
    expect(MINERS_PHOTO.width / MINERS_PHOTO.height).toBeCloseTo(SMALL_PROPS.photo[0] / SMALL_PROPS.photo[1], 2);
  });
});

it('Dani arca leváltja a szürke dobozt, és a szoba felé néz', () => {
  const reflection = new WindowReflection(), dani = bust('dani');
  expect(reflection.bust.getObjectByName('placeholder')).toBeDefined();
  reflection.attach(dani);
  expect(reflection.bust.getObjectByName('placeholder')).toBeUndefined();
  reflection.bust.updateMatrixWorld(true);
  expect(find(reflection.bust, 'head').getWorldDirection(new Vector3()).z).toBeCloseTo(-1);
});

import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, SphereGeometry, CylinderGeometry } from 'three';
import { MINE as M } from '../../config';
import { rackAt, TAG_BOARD } from './pieces';

const { corridor: O, plant: P } = M, Z0 = P.z0 + P.wall;

/** Az 1986-os folyosó saját fényei: izzók, égő sisaklámpák a szekrényben és a kiadóablak mögötti polcokon, és az óra járó mutatója. */
export function createPast1986(): { group: Group; second: Mesh } {
  const group = new Group(), { bulbs, color, glow, lens } = O.past, warm = (level: number) => new MeshBasicMaterial({ color: new Color(color).multiplyScalar(level) });
  group.name = 'past1986';
  const light = warm(glow), lamps: [number, number, number, boolean][] = [];
  for (const [x, , z] of bulbs) { const m = new Mesh(new SphereGeometry(0.05, 14, 10).scale(1, 1.15, 1), light); m.position.set(x, 2.46, z); group.add(m); }
  for (let i = 0; i < TAG_BOARD.columns * TAG_BOARD.rows; i++) if (i !== TAG_BOARD.painted) { const [x, y, z] = rackAt(i); lamps.push([O.rack.x + x, O.rack.y + y + 0.166, Z0 + z + 0.0555, false]); }
  // A lámpakamra nyugati polcain, a kiadóablakkal szemben.
  for (const y of [1.255, 0.355]) for (let z = -14.9; z < -11.6; z += 0.19) lamps.push([P.x0 + P.wall + 0.32, y + 0.225, z, true]);
  const glass = new InstancedMesh(new CylinderGeometry(0.024, 0.024, 0.003, 14).rotateX(Math.PI / 2), warm(lens), lamps.length), place = new Matrix4(), turned = new Matrix4().makeRotationY(Math.PI / 2);
  lamps.forEach(([x, y, z, side], i) => { if (side) place.copy(turned); else place.identity(); glass.setMatrixAt(i, place.setPosition(x, y, z)); });
  const second = new Mesh(new BoxGeometry(0.0035, 0.16, 0.002).translate(0, 0.05, 0), new MeshBasicMaterial({ color: 0x4a0d08 }));
  second.position.set(O.clock.x, O.clock.y, Z0 + 0.085);
  second.name = 'secondHand';
  group.add(glass, second);
  return { group, second };
}

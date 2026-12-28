import { CylinderGeometry, type BufferGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TUNNEL as T } from '../config';
import { tunnelAt, tunnelFloor } from './cellarPlan';

const RIM = 0.0245, GAP = 0.036, HINGE = 0.064;
const wire = (points: readonly (readonly [number, number, number])[], r: number, steps = 20): BufferGeometry => new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), steps, r, 7);

/** Papa szemüvege: régi, vastag, sötétbarna keret, kerekded lencsékkel. A földön hever, az egyik szára kinyitva, a másik félig behajolva. */
export class Glasses {
  readonly object = new Group();
  readonly frame = new MeshStandardMaterial({ color: 0x2a1710, roughness: 0.28, name: 'glassesFrame' });
  /** A telefon fénye a lencséken: az `emissiveIntensity` a megcsillanás. */
  readonly lens = new MeshStandardMaterial({ color: 0xaebfc4, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.3, emissive: 0xe8f1ff, emissiveIntensity: 0, name: 'glassesLens' });

  constructor() {
    const { glasses: { beyond, off, yaw } } = T, s = T.length + beyond, p = tunnelAt(s, off);
    const rims = [-1, 1].map((e) => new TorusGeometry(RIM, 0.0034, 10, 36).scale(1.06, 0.94, 1.25).translate(e * GAP, 0, 0));
    const temple = (e: number, fold: number) => {
      const c = Math.cos(fold), q = Math.sin(fold), at = (d: number, y: number): [number, number, number] => [e * HINGE - e * d * q, y, -d * c];
      return wire([at(0, 0.006), at(0.05, 0.006), at(0.1, 0.004), at(0.122, -0.006), at(0.136, -0.028), at(0.134, -0.044)], 0.0024, 26);
    };
    const bridge = wire([[-GAP + RIM - 0.001, 0.007, 0], [-0.006, 0.015, 0.002], [0.006, 0.015, 0.002], [GAP - RIM + 0.001, 0.007, 0]], 0.003);
    const ends = [-1, 1].map((e) => wire([[e * (GAP + RIM - 0.001), 0.006, 0], [e * (HINGE - 0.001), 0.007, 0], [e * HINGE, 0.006, -0.003]], 0.0034, 8));
    const pads = [-1, 1].map((e) => wire([[e * (GAP - RIM), 0, 0], [e * 0.009, -0.004, -0.006], [e * 0.008, -0.011, -0.007]], 0.0014, 10));
    const frame = new Mesh(mergeGeometries([...rims, temple(-1, 0.04), temple(1, 0.75), bridge, ...ends, ...pads].map((g) => g.index ? g.toNonIndexed() : g)), this.frame);
    const lens = new Mesh(mergeGeometries([-1, 1].map((e) => new CylinderGeometry(RIM, RIM, 0.0012, 28).rotateX(Math.PI / 2).translate(e * GAP, 0, 0))), this.lens);
    frame.name = 'glasses';
    lens.name = 'glasses:lens';
    frame.castShadow = true;
    const { object } = this;
    object.name = 'glasses';
    object.add(frame, lens);
    // A lencsék alján és a szárak végén áll, a lencséje a rács felé dől.
    object.position.set(p.x, tunnelFloor(s) + RIM + 0.007, p.z);
    object.rotation.set(-0.3, p.yaw + MathUtils.degToRad(yaw), 0.07, 'YXZ');
  }
}

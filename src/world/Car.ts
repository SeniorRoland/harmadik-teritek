import {
  BoxGeometry, type BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, Shape, TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GROUND, PROLOGUE as P } from '../config';
import type { CarPose } from '../sequences/Prologue';
import { beam, quad } from './boxes';
import { CarCabin } from './CarCabin';
import { NOISE_GLSL } from './noise';
import { CAR_LIGHT, snowOnTop } from './streetLight';
import type { Surfaces } from './surfaces';
import { mound } from './yardObjects';

const PAINT = 0x5b1f1c, WHEELS = [[1.22, 1], [1.22, -1], [-1.25, 1], [-1.25, -1]] as const, RADIUS = 0.29;

/** A karosszéria oldalnézete, kivágott kerékívekkel. */
function sideShape(): Shape {
  const s = new Shape();
  s.moveTo(-1.9, 0.34); s.lineTo(-1.95, 0.55); s.lineTo(-1.9, 0.9); s.lineTo(0.95, 0.92); s.lineTo(1.72, 0.79); s.lineTo(1.9, 0.68); s.lineTo(1.93, 0.4); s.lineTo(1.86, 0.27);
  s.lineTo(1.22 + 0.36, 0.25); s.absarc(1.22, RADIUS, 0.36, -0.1, Math.PI + 0.1, false);
  s.lineTo(-1.25 + 0.36, 0.22); s.absarc(-1.25, RADIUS, 0.36, -0.1, Math.PI + 0.1, false);
  s.closePath();
  return s;
}

/** Dani régi, kis autója. Kívülről a karosszéria, belülről az utastér látszik; közös a mozgásuk és a lámpáik. */
export class Car {
  readonly object = new Group();
  readonly cabin: CarCabin;
  /** A csomagtérajtó nyitottsága, 0..1. */
  hatch = 0;
  readonly body = new Group();
  private readonly shell = new Group();
  private readonly lid = new Group();
  private readonly wheels: Group[] = [];
  private readonly blinkers: MeshBasicMaterial;
  private readonly beams: MeshBasicMaterial;
  private readonly packed: Mesh;
  readonly triangle: Group;
  private time = 0;
  private turned = 0;

  constructor(surfaces: Surfaces) {
    this.object.name = 'car';
    this.object.visible = false;
    this.cabin = new CarCabin();
    this.body.add(this.shell, this.cabin.object);
    this.object.add(this.body);

    const snowy = snowOnTop(0.55, 0.9);
    const paint = surfaces.paint(new MeshStandardMaterial({ color: PAINT, roughness: 0.35, metalness: 0.25, name: 'car-paint' }), snowy);
    const dark = surfaces.paint(new MeshStandardMaterial({ color: 0x0e0f11, roughness: 0.7, name: 'car-dark' }), snowOnTop(0.8, 1));
    const glass = surfaces.paint(new MeshStandardMaterial({ color: 0x07090c, roughness: 0.12, metalness: 0.4, name: 'car-glass' }), /* glsl */ `
    // Az üvegre alul hó rakódott, fölötte szétszórt pelyhek és jég.
    vec3 pane = wp - vec3(${P.stop.x.toFixed(1)}, ${GROUND.level.toFixed(3)}, 0.0);
    vec2 at = vec2(pane.x + pane.z, pane.y) + 9.0;
    // A hátsó ablak meredek, ott több hó marad meg.
    float back = 1.0 - smoothstep(-1.42, -1.36, pane.x), rough = fbm(at * 9.0), flake = vnoise(at * 85.0) * 0.6 + vnoise(at * 41.0) * 0.4;
    float crust = 1.0 - smoothstep(0.02, 0.09, pane.y - 0.95 - (0.13 + 0.24 * back) * rough);
    float ice = 0.16 + 0.24 * back + 0.5 * smoothstep(0.56, 0.72, flake) + 0.35 * smoothstep(1.3, 1.46, pane.y + 0.08 * rough);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.66, 0.72), max(crust * 0.95, min(ice, 0.7) * (0.6 + 0.4 * rough)));`, NOISE_GLSL);
    const chrome = surfaces.paint(new MeshStandardMaterial({ color: 0x9a9c9e, roughness: 0.4, metalness: 0.8, name: 'car-chrome' }));
    const add = (parent: Group, material: MeshStandardMaterial | MeshBasicMaterial, ...parts: BufferGeometry[]) => {
      const mesh = new Mesh(mergeGeometries(parts.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; })), material);
      parent.add(mesh);
      return mesh;
    };

    // A motorháztető belülről is látszik, ezért nem a külső héjé.
    const hoodTop = quad([0.95, 0.925, 0.72], [1.74, 0.8, 0.68], [1.74, 0.8, -0.68], [0.95, 0.925, -0.72]);
    add(this.body, paint, hoodTop);
    add(this.shell, paint,
      new ExtrudeGeometry(sideShape(), { depth: 1.5, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.07, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -0.75),
      // Oszlopok és tető.
      ...[-1, 1].flatMap((s) => [
        beam([0.98, 0.9, s * 0.74], [0.27, 1.42, s * 0.6], 0.06, 0.07), beam([-0.42, 0.9, s * 0.77], [-0.45, 1.42, s * 0.61], 0.06, 0.09), beam([-1.75, 0.88, s * 0.74], [-1.33, 1.42, s * 0.59], 0.07, 0.17),
      ]),
      new BoxGeometry(1.72, 0.05, 1.24, 6, 1, 6).translate(-0.53, 1.435, 0));
    add(this.shell, glass,
      quad([0.97, 0.91, 0.71], [0.97, 0.91, -0.71], [0.28, 1.41, -0.58], [0.28, 1.41, 0.58]),
      ...[-1, 1].map((s) => (s > 0
        ? quad([-1.7, 0.9, 0.76], [0.95, 0.9, 0.76], [0.27, 1.41, 0.605], [-1.33, 1.41, 0.605])
        : quad([0.95, 0.9, -0.76], [-1.7, 0.9, -0.76], [-1.33, 1.41, -0.605], [0.27, 1.41, -0.605]))));
    add(this.shell, dark,
      new BoxGeometry(0.16, 0.17, 1.62).translate(1.92, 0.42, 0), new BoxGeometry(0.15, 0.17, 1.62).translate(-1.92, 0.42, 0),
      new BoxGeometry(0.02, 0.13, 0.74).translate(1.915, 0.63, 0),
      ...[-1, 1].flatMap((s) => [
        new BoxGeometry(2.0, 0.05, 0.02).translate(-0.02, 0.6, s * 0.825), new BoxGeometry(0.13, 0.12, 0.17).translate(0.72, 0.98, s * 0.88),
        new BoxGeometry(0.008, 0.6, 0.012).translate(-0.36, 0.62, s * 0.822), new BoxGeometry(0.008, 0.5, 0.012).translate(0.78, 0.66, s * 0.822),
      ]),
      // A kerékjárat sötét belseje.
      ...WHEELS.map(([x, s]) => new BoxGeometry(0.66, 0.5, 0.5).translate(x, 0.36, s * 0.5)));
    add(this.shell, chrome, ...[-1, 1].map((s) => new BoxGeometry(0.13, 0.022, 0.025).translate(-0.22, 0.8, s * 0.835)), new BoxGeometry(0.012, 0.11, 0.5).translate(-2.0, 0.44, 0));
    // Hó a tetőn és a szélvédő tövében.
    add(this.shell, surfaces.outdoor('snow'), mound({ x0: -1.36, x1: 0.28, y0: 1.45, y1: 1.56, z0: -0.6, z1: 0.6 }, 4, 12), mound({ x0: 0.93, x1: 1.12, y0: 0.9, y1: 0.97, z0: -0.7, z1: 0.7 }, 4, 8));

    this.beams = new MeshBasicMaterial({ color: 0xffffff });
    add(this.shell, this.beams, ...[-1, 1].map((s) => new BoxGeometry(0.03, 0.13, 0.24).translate(1.925, 0.66, s * 0.56)));
    add(this.shell, new MeshBasicMaterial({ color: new Color(0.5, 0.012, 0.008) }), ...[-1, 1].map((s) => new BoxGeometry(0.03, 0.2, 0.15).translate(-1.985, 0.72, s * 0.66)));
    this.blinkers = new MeshBasicMaterial({ color: 0x000000 });
    add(this.shell, this.blinkers, ...[-1, 1].flatMap((s) => [new BoxGeometry(0.035, 0.12, 0.09).translate(1.92, 0.66, s * 0.735), new BoxGeometry(0.032, 0.08, 0.15).translate(-1.987, 0.575, s * 0.66)]));

    // Csomagtérajtó: a tető hátuljánál fordul fel.
    this.lid.position.set(-1.36, 1.42, 0);
    const local = (x: number, y: number, z: number) => [x + 1.36, y - 1.42, z];
    add(this.lid, glass, quad(local(-1.42, 1.37, -0.55), local(-1.78, 0.96, -0.66), local(-1.78, 0.96, 0.66), local(-1.42, 1.37, 0.55)));
    add(this.lid, paint, beam([0, 0, 0.6], [-0.44, -0.48, 0.71], 0.05, 0.1), beam([0, 0, -0.6], [-0.44, -0.48, -0.71], 0.05, 0.1), new BoxGeometry(0.07, 0.05, 1.24).translate(-0.02, -0.01, 0),
      new BoxGeometry(0.05, 0.42, 1.44).translate(-0.6, -0.68, 0), new BoxGeometry(0.16, 0.05, 1.44).translate(-0.52, -0.48, 0));
    this.shell.add(this.lid);
    // A csomagtér sötét belseje csak nyitva látszik.
    add(this.shell, dark, new BoxGeometry(0.02, 0.8, 1.36).translate(-1.3, 0.92, 0), new BoxGeometry(0.62, 0.02, 1.36).translate(-1.62, 0.905, 0));

    const tyre = new MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.95, name: 'car-tyre' });
    surfaces.paint(tyre, snowOnTop(0.85, 1.1));
    const ring = new Shape().absarc(0, 0, RADIUS, 0, Math.PI * 2, false) as Shape;
    ring.holes.push(new Path().absarc(0, 0, 0.18, 0, Math.PI * 2, true) as Path);
    for (const [x, s] of WHEELS) {
      const wheel = new Group();
      add(wheel, tyre, new ExtrudeGeometry(ring, { depth: 0.13, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.018, bevelSegments: 2, curveSegments: 26 }).translate(0, 0, -0.065));
      add(wheel, chrome, new CylinderGeometry(0.185, 0.185, 0.07, 26).rotateX(Math.PI / 2), new TorusGeometry(0.172, 0.014, 6, 26).translate(0, 0, s * 0.055),
        ...Array.from({ length: 5 }, (_, i) => new BoxGeometry(0.045, 0.15, 0.03).translate(0, 0.09, s * 0.045).rotateZ((i / 5) * Math.PI * 2)), new CylinderGeometry(0.04, 0.04, 0.12, 12).rotateX(Math.PI / 2));
      wheel.position.set(x, RADIUS, s * 0.73);
      this.wheels.push(wheel);
      this.object.add(wheel);
    }
    // Felpréselt hó a kerekek előtt, miután elakadt.
    this.packed = add(this.object, surfaces.outdoor('snow'), ...WHEELS.map(([x, s]) => mound({ x0: x + 0.12, x1: x + 0.62, y0: -0.02, y1: 0.2, z0: s * 0.73 - 0.24, z1: s * 0.73 + 0.24 }, 2, 10)));

    this.triangle = createTriangle(surfaces);
  }

  /** `seated`: belülről látszik. Az autó a prológus után is a helyén marad, amíg a helyszín látszik. */
  update(dt: number, pose: CarPose, seated: boolean, steady: boolean): void {
    this.time += dt;
    const { object, body } = this, { head, blink } = P;
    object.position.set(pose.x, GROUND.level + 0.03, pose.z);
    object.rotation.y = pose.yaw;
    body.position.y = pose.lift;
    body.rotation.set(pose.roll, 0, pose.pitch);
    this.shell.visible = !seated;
    this.cabin.object.visible = seated;
    this.turned += (pose.speed / RADIUS + pose.spin * 42) * dt;
    this.wheels.forEach((w, i) => { w.rotation.z = -this.turned * (i < 2 || pose.spin === 0 ? 1 : 0); w.rotation.y = i < 2 ? -pose.steer * 0.35 : 0; });
    this.packed.visible = pose.speed === 0;
    this.lid.rotation.z += (this.hatch * -1.25 - this.lid.rotation.z) * Math.min(1, dt * 5);
    object.updateMatrixWorld(true);

    const cos = Math.cos(pose.yaw), sin = Math.sin(pose.yaw), dip = head.tilt + pose.pitch;
    CAR_LIGHT.carHead.value.set(pose.x + cos * head.ahead, GROUND.level + head.height, pose.z - sin * head.ahead, head.power);
    CAR_LIGHT.carDir.value.set(cos * Math.cos(dip), Math.sin(dip), -sin * Math.cos(dip));
    const flash = seated ? 0 : steady ? 0.45 : Math.max(0, Math.min(1, 6 * Math.sin((this.time / blink.period) * Math.PI * 2)));
    CAR_LIGHT.carBlink.value.set(pose.x, GROUND.level + blink.height, pose.z, flash * blink.power);
    this.blinkers.color.setRGB(0.12 + 5 * flash, 0.03 + 1.7 * flash, 0.05 * flash);
    this.beams.color.setRGB(6, 5.2, 4);
    if (seated) this.cabin.update(dt, pose);
  }

  /** Amikor a helyszín eltűnik, a lámpák sem számolnak tovább. */
  static lightsOff(): void { CAR_LIGHT.carHead.value.w = CAR_LIGHT.carBlink.value.w = 0; }
}

/** Elakadásjelző háromszög, talppal. A fényvisszaverő magától is dereng, mint a lámpák fényében. */
function createTriangle(surfaces: Surfaces): Group {
  const group = new Group(), bar = (size: number, width: number, z: number) => {
    const shape = new Shape(), hole = new Path(), h = (size * Math.sqrt(3)) / 2, inner = size - width * 3.46, k = (inner * Math.sqrt(3)) / 2;
    shape.moveTo(-size / 2, 0); shape.lineTo(size / 2, 0); shape.lineTo(0, h); shape.closePath();
    hole.moveTo(-inner / 2, width); hole.lineTo(0, width + k); hole.lineTo(inner / 2, width); hole.closePath();
    shape.holes.push(hole);
    return new ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false }).translate(0, 0, z);
  };
  const red = surfaces.paint(new MeshStandardMaterial({ color: 0xc01208, emissive: 0x7a0a04, emissiveIntensity: 0.5, roughness: 0.4, name: 'triangle' }));
  const foot = surfaces.paint(new MeshStandardMaterial({ color: 0x2a2b2d, roughness: 0.6, metalness: 0.4, name: 'triangle-foot' }));
  const stand = new Mesh(mergeGeometries([new BoxGeometry(0.36, 0.015, 0.025).rotateY(0.6).translate(0, 0.008, 0), new BoxGeometry(0.36, 0.015, 0.025).rotateY(-0.6).translate(0, 0.008, 0)]), foot);
  group.add(new Mesh(bar(0.44, 0.045, -0.006).translate(0, 0.03, 0), red), stand);
  group.name = 'triangle';
  return group;
}

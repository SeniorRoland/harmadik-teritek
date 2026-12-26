import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Shape, SRGBColorSpace, TorusGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PROLOGUE as P } from '../config';
import type { CarPose } from '../sequences/Prologue';
import { TEXTS } from '../story/chapter1/texts.hu';
import { beam, quad } from './boxes';
import { drawDashPhone, drawGauges } from './carScreens';
import { NOISE_GLSL } from './noise';

const CLUSTER = [0.505, 0.885, P.eye.z] as const, PHONE = [0.47, 1.0, -0.04] as const;
const WHEEL = { x: 0.3, y: 0.845, z: P.eye.z, radius: 0.18, tilt: 0.42 };

/** Az utastér saját fényei a műszerfal, a telefon és a hóról visszaverődő fényszóró; a világ lámpái ide nem érnek. */
const interior = () => new ShaderMaterial({
  vertexShader: 'attribute vec3 color; varying vec3 vColor, vAt, vN; void main() { vColor = color; vAt = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    varying vec3 vColor, vAt, vN;
    ${NOISE_GLSL}
    float lit(vec3 at, vec3 n, float soft) { vec3 d = at - vAt; float q = dot(d, d); return (0.18 + 0.82 * max(dot(n, d) / sqrt(q), 0.0)) / (q + soft); }
    void main() {
      vec3 n = normalize(gl_FrontFacing ? vN : -vN);
      vec3 light = vec3(1.0, 0.55, 0.22) * 0.02 * lit(vec3(${CLUSTER.map((v, i) => (v - (i === 0 ? 0.07 : 0)).toFixed(3)).join(', ')}), n, 0.012);
      light += vec3(0.55, 0.75, 1.0) * 0.014 * lit(vec3(${(PHONE[0] - 0.09).toFixed(3)}, ${PHONE[1].toFixed(3)}, ${PHONE[2].toFixed(3)}), n, 0.01);
      // A havas út derengése a szélvédőn át: elölről jön, hátrafelé fogy.
      light += vec3(0.8, 0.78, 0.72) * (0.07 + 0.22 * max(n.x, 0.0) + 0.2 * max(n.y, 0.0) * smoothstep(-0.4, 0.9, vAt.x)) * smoothstep(-2.2, 0.8, vAt.x);
      float grain = 0.85 + 0.3 * vnoise(vAt.xz * 240.0 + vAt.y * 190.0);
      gl_FragColor = vec4(vColor * light * grain, 1.0);
    }`,
  side: DoubleSide,
});

/** Szélvédő: rátapadó hópelyhek, amelyeket a lapátok ívben letörölnek, a szélén jég. */
const windshield = () => new ShaderMaterial({
  uniforms: { time: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform float time;
    varying vec2 vUv;
    ${NOISE_GLSL}
    const float PERIOD = 1.9;
    // Mikor járt itt utoljára a lapát? A nagy érték azt jelenti, hogy sosem.
    float since(vec2 p, vec2 pivot) {
      vec2 d = p - pivot;
      float r = length(d), a = atan(d.y, d.x) / 3.14159;
      if (r < 0.09 || r > 0.56 || a < 0.03 || a > 0.63) return 9.0;
      float at = (a - 0.03) / 0.6, t = fract(time / PERIOD) * 2.0;
      float up = at, down = 2.0 - at;
      float last = t >= down ? t - down : t >= up ? t - up : t + 2.0 - down;
      return last * PERIOD * 0.5;
    }
    void main() {
      vec2 p = vec2(vUv.x * 1.42, vUv.y * 0.72);
      float age = min(since(p, vec2(0.28, -0.03)), since(p, vec2(0.86, -0.03)));
      float dirty = clamp(age / 3.0, 0.0, 1.0), snow = 0.0;
      for (int i = 0; i < 2; i++) {
        float s = i == 0 ? 62.0 : 104.0;
        vec2 cell = floor(p * s), f = fract(p * s) - 0.5, off = 0.6 * (vec2(hash(cell + 2.0), hash(cell + 7.0)) - 0.5);
        float born = hash(cell + float(i) * 13.0);
        snow = max(snow, step(born, dirty * 0.75) * (1.0 - smoothstep(0.16, 0.34, length(f - off))));
      }
      float edge = min(min(vUv.x, 1.0 - vUv.x) * 1.9, min(vUv.y * 1.2, (1.0 - vUv.y)));
      float ice = 1.0 - smoothstep(0.0, 0.13, edge + 0.09 * (fbm(p * 14.0) - 0.4));
      float a = max(0.6 * snow, 0.8 * ice * (age > 8.0 ? 1.0 : 0.25));
      gl_FragColor = vec4(vec3(0.1, 0.105, 0.115) * (0.7 + 0.6 * vnoise(p * 50.0)), a + 0.02);
    }`,
  transparent: true, depthWrite: false, side: DoubleSide,
});

/** Oldalsó és hátsó ablak: alul felgyűlt hó, jeges szél, rátapadt pelyhek. Középen ki lehet látni. `heated`: hátsó ablak fűtőszálakkal. */
const sideGlass = (heated: boolean) => new ShaderMaterial({
  vertexShader: 'attribute vec4 edge; attribute vec2 at; varying vec4 vEdge; varying vec2 vPane; void main() { vEdge = edge; vPane = at; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    varying vec4 vEdge;
    varying vec2 vPane;
    ${NOISE_GLSL}
    float flakes(float size, float share) {
      vec2 cell = floor(vPane * size), f = fract(vPane * size) - 0.5, off = 0.6 * (vec2(hash(cell + 2.0), hash(cell + 7.0)) - 0.5);
      return step(hash(cell + size), share) * (1.0 - smoothstep(0.14, 0.36, length(f - off)));
    }
    void main() {
      float rough = fbm(vPane * 9.0), fine = vnoise(vPane * 70.0);
      // Az első él az ablak alja: ott a legvastagabb a hó.
      float drift = 1.0 - smoothstep(0.0, 0.035, vEdge.x - 0.13 * rough - 0.02 * fine);
      float rim = min(vEdge.x, min(vEdge.y, min(vEdge.z, vEdge.w)));
      float ice = 1.0 - smoothstep(0.0, 0.11, rim + 0.1 * (rough - 0.45));
      float share = ${heated ? '0.55' : '0.3'}, stuck = max(flakes(58.0, share), flakes(97.0, share));
      float a = max(max(drift * 0.96, ice * 0.72), max(stuck * 0.62, 0.14 + 0.16 * smoothstep(0.45, 0.8, rough)));
      vec3 color = mix(vec3(0.028, 0.036, 0.05), vec3(0.062, 0.072, 0.092), max(drift, max(ice * 0.8, stuck))) * (0.75 + 0.5 * fine);
      ${heated ? 'float wire = 1.0 - smoothstep(0.0012, 0.0026, abs(fract(vEdge.x / 0.055) - 0.5) * 0.055); color = mix(color, vec3(0.03, 0.012, 0.004), wire * (1.0 - drift)); a = max(a, wire * 0.85);' : ''}
      gl_FragColor = vec4(color, a);
    }`,
  transparent: true, depthWrite: false, side: DoubleSide,
});

/** Üvegtábla négy sarokból, körben haladva; az első él az alja. Minden pont tudja, milyen messze van a négy éltől. */
function pane(...corners: [number[], number[], number[], number[]]): BufferGeometry {
  const c = corners.map((p) => new Vector3(...(p as [number, number, number]))) as [Vector3, Vector3, Vector3, Vector3];
  const right = c[1].clone().sub(c[0]).normalize(), normal = right.clone().cross(c[3].clone().sub(c[0])).normalize(), up = normal.clone().cross(right);
  const inward = c.map((p, i) => normal.clone().cross(c[(i + 1) % 4]!.clone().sub(p).normalize()));
  const position: number[] = [], edge: number[] = [], at: number[] = [];
  for (const i of [0, 1, 2, 0, 2, 3]) {
    const p = c[i]!;
    position.push(p.x, p.y, p.z);
    edge.push(...inward.map((n, k) => n.dot(p.clone().sub(c[k]!))));
    at.push(right.dot(p) + 5, up.dot(p) + 5);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('edge', new Float32BufferAttribute(edge, 4));
  g.setAttribute('at', new Float32BufferAttribute(at, 2));
  return g;
}

const tint = new Color();
function painted(color: number, g: BufferGeometry): BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g, count = n.getAttribute('position').count, c = new Float32Array(count * 3);
  for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
  tint.set(color);
  for (let i = 0; i < count; i++) tint.toArray(c, i * 3);
  n.setAttribute('color', new Float32BufferAttribute(c, 3));
  return n;
}
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.02) =>
  new RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, 2, r).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** Az utastér Dani szemével. Előre a +X, jobbra a +Z. */
export class CarCabin {
  readonly object = new Group();
  private readonly wheel = new Group();
  private readonly wipers: Group[] = [];
  private readonly glass = windshield();
  private readonly gauges: { texture: CanvasTexture; canvas: HTMLCanvasElement } | undefined;
  private shown = -1;

  constructor() {
    this.object.name = 'cabin';
    const plastic = 0x3a3b3d, soft = 0x4b4a48, cloth = 0x53565c, roof = 0x8a867c;
    // A műszerfal keresztmetszete az ülés felé domborodik.
    const dash = new Shape();
    dash.moveTo(1.0, 0.9); dash.lineTo(0.66, 0.945); dash.quadraticCurveTo(0.55, 0.94, 0.53, 0.88); dash.lineTo(0.5, 0.72); dash.quadraticCurveTo(0.5, 0.62, 0.62, 0.58); dash.lineTo(1.0, 0.5); dash.closePath();
    const hood = new Shape();
    hood.absarc(0, 0, 0.17, 0, Math.PI, false); hood.absarc(0, 0, 0.155, Math.PI, 0, true); hood.closePath();
    const parts = [
      painted(plastic, new ExtrudeGeometry(dash, { depth: 1.5, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -0.75)),
      // Szemellenző a műszerek fölött.
      painted(0x232425, new ExtrudeGeometry(hood, { depth: 0.16, bevelEnabled: false, curveSegments: 20 }).scale(1, 0.62, 1).rotateY(Math.PI / 2).translate(0.45, CLUSTER[1] - 0.02, CLUSTER[2])),
      painted(0x1c1d1e, box(0.485, 0.53, 0.76, 0.85, -0.12, 0.2)), painted(0x1c1d1e, box(0.49, 0.53, 0.62, 0.73, -0.1, 0.18)), painted(soft, box(0.5, 0.56, 0.62, 0.78, 0.3, 0.72)),
      ...[-0.66, 0.08, 0.66].map((z) => painted(0x151617, box(0.5, 0.545, 0.83, 0.9, z - 0.06, z + 0.06, 0.012))),
      painted(plastic, box(-0.5, 0.52, 0.3, 0.46, -0.1, 0.1)), painted(0x1a1a1b, new CylinderGeometry(0.012, 0.014, 0.2, 10).rotateZ(0.12).translate(0.22, 0.55, 0)), painted(0x222, box(0.17, 0.23, 0.63, 0.69, -0.028, 0.028, 0.025)),
      // Oszlopok, tető, ajtók.
      ...[-1, 1].flatMap((s) => [
        painted(roof, beam([1.0, 0.9, s * 0.75], [0.26, 1.43, s * 0.6], 0.05, 0.075)), painted(roof, beam([-0.42, 0.9, s * 0.76], [-0.45, 1.43, s * 0.6], 0.07, 0.11)), painted(roof, beam([-1.75, 0.88, s * 0.74], [-1.33, 1.42, s * 0.58], 0.1, 0.2)),
        painted(plastic, box(-1.7, 0.96, 0.28, 0.9, s * 0.78 - 0.04, s * 0.78 + 0.04)), painted(soft, box(-0.35, 0.45, 0.62, 0.7, s * 0.72 - 0.05, s * 0.72 + 0.05)), painted(roof, beam([0.27, 1.42, s * 0.59], [-1.35, 1.42, s * 0.59], 0.05, 0.06)),
      ]),
      painted(roof, box(-1.4, 0.28, 1.415, 1.45, -0.62, 0.62)), painted(roof, box(0.2, 0.31, 1.385, 1.43, -0.6, 0.6)), painted(roof, box(0.1, 0.24, 1.385, 1.4, -0.56, -0.12, 0.007)), painted(roof, box(0.1, 0.24, 1.385, 1.4, 0.12, 0.56, 0.007)),
      painted(0x141415, box(-1.8, 1.0, 0.26, 0.3, -0.75, 0.75)), painted(0x141415, box(0.93, 0.98, 0.28, 0.9, -0.75, 0.75)), painted(plastic, box(-1.9, -1.3, 0.82, 0.9, -0.74, 0.74)), painted(plastic, beam([-1.75, 0.9, 0], [-1.75, 0.3, 0], 0.05, 1.5)),
      // Ülések: Danié mögötte van, csak oldalra nézve látszik.
      ...[-0.36, 0.36].flatMap((z) => [painted(cloth, box(-0.62, -0.08, 0.36, 0.55, z - 0.25, z + 0.25, 0.06)), painted(cloth, box(-0.78, -0.6, 0.5, 1.08, z - 0.24, z + 0.24, 0.07)), painted(cloth, box(-0.8, -0.7, 1.12, 1.3, z - 0.12, z + 0.12, 0.04))]),
      painted(cloth, box(-1.45, -0.95, 0.36, 0.55, -0.66, 0.66, 0.06)), painted(cloth, box(-1.6, -1.42, 0.5, 0.98, -0.66, 0.66, 0.06)),
      // Tükör, telefontartó.
      painted(0x101011, box(0.285, 0.31, 1.3, 1.365, -0.11, 0.11, 0.012)), painted(0x101011, new CylinderGeometry(0.007, 0.007, 0.06, 8).translate(0.31, 1.385, 0)),
      painted(0x0c0c0d, beam([0.56, 0.93, PHONE[2]], [PHONE[0] + 0.015, 0.985, PHONE[2]], 0.018, 0.018)), painted(0x0c0c0d, box(PHONE[0] + 0.006, PHONE[0] + 0.016, 0.94, 1.0, PHONE[2] - 0.044, PHONE[2] + 0.044, 0.004)),
    ];
    const material = interior();
    this.object.add(new Mesh(mergeGeometries(parts), material));

    // Kormány: a tengelye a sofőr felé dől.
    const rim = mergeGeometries([
      painted(0x19191a, new TorusGeometry(WHEEL.radius, 0.0145, 12, 44)), painted(0x222324, new CylinderGeometry(0.052, 0.058, 0.03, 24).rotateX(Math.PI / 2)),
      ...[0, Math.PI, -Math.PI / 2].map((a) => painted(0x222324, new BoxGeometry(WHEEL.radius - 0.03, 0.03, 0.013).translate(WHEEL.radius / 2, 0, 0).rotateZ(a))),
    ]);
    const column = new Group();
    column.position.set(WHEEL.x, WHEEL.y, WHEEL.z);
    column.rotation.set(0, -Math.PI / 2, 0);
    column.rotateX(-WHEEL.tilt);
    // A shader a saját helyén számol fényt, ezért a kormány geometriája az utastérben áll, a csoport csak forgat.
    column.updateMatrix();
    this.wheel.add(new Mesh(rim, wheelMaterial(column.matrix)));
    column.add(this.wheel);
    this.object.add(column);

    const front = quad([0.985, 0.915, -0.71], [0.985, 0.915, 0.71], [0.285, 1.415, 0.58], [0.285, 1.415, -0.58]);
    const glass = new Mesh(front, this.glass);
    glass.renderOrder = 3;
    this.object.add(glass);
    const sides = mergeGeometries([-1, 1].flatMap((s) => [
      pane([0.95, 0.9, s * 0.77], [-0.4, 0.9, s * 0.77], [-0.43, 1.41, s * 0.605], [0.27, 1.41, s * 0.605]),
      pane([-0.44, 0.9, s * 0.77], [-1.68, 0.9, s * 0.76], [-1.33, 1.41, s * 0.6], [-0.47, 1.41, s * 0.605]),
    ]));
    for (const m of [new Mesh(sides, sideGlass(false)), new Mesh(pane([-1.78, 0.92, 0.68], [-1.78, 0.92, -0.68], [-1.38, 1.41, -0.56], [-1.38, 1.41, 0.56]), sideGlass(true))]) {
      m.renderOrder = 3;
      this.object.add(m);
    }
    // Lapátok: a szélvédő síkjában, a tövénél forognak.
    const plane = new Matrix4().makeBasis({ x: 0, y: 0, z: 1 } as never, { x: -0.814, y: 0.581, z: 0 } as never, { x: -0.581, y: -0.814, z: 0 } as never);
    for (const z of [-0.43, 0.15]) {
      const mount = new Group(), arm = new Group();
      mount.matrixAutoUpdate = false;
      mount.matrix.copy(plane).setPosition(0.995, 0.92, z);
      arm.add(new Mesh(mergeGeometries([painted(0x0a0a0b, new BoxGeometry(0.3, 0.012, 0.01).translate(0.15, 0, -0.012)), painted(0x0a0a0b, new BoxGeometry(0.46, 0.016, 0.012).translate(0.33, 0, -0.012))]), new MeshBasicMaterial({ color: 0x050506 })));
      mount.add(arm);
      this.wipers.push(arm);
      this.object.add(mount);
    }

    if (typeof document === 'undefined') return;
    const screen = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const context = canvas.getContext('2d');
      if (context) draw(context);
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 8;
      return { canvas, texture };
    };
    this.gauges = screen(768, 320, (c) => drawGauges(c, 0, 0));
    const face = new Mesh(new PlaneGeometry(0.29, 0.121), new MeshBasicMaterial({ map: this.gauges.texture, color: 0xb0b0b0 }));
    face.position.set(CLUSTER[0], CLUSTER[1], CLUSTER[2]);
    face.rotation.set(0, -Math.PI / 2, 0);
    face.rotateX(-0.2);
    const phone = new Mesh(new PlaneGeometry(0.074, 0.152), new MeshBasicMaterial({ map: screen(444, 912, (c) => drawDashPhone(c, P.clock, TEXTS['prologue.noSignal']!)).texture, color: 0x9a9a9a }));
    phone.position.set(PHONE[0], PHONE[1], PHONE[2]);
    phone.rotation.set(0, -Math.PI / 2 - 0.35, 0);
    phone.rotateX(-0.12);
    const back = new Mesh(new RoundedBoxGeometry(0.08, 0.16, 0.009, 3, 0.004).translate(0, 0, -0.0052), new MeshBasicMaterial({ color: 0x060607 }));
    phone.add(back);
    this.object.add(face, phone);
  }

  update(dt: number, pose: CarPose): void {
    const time = this.glass.uniforms['time']!;
    time.value += dt;
    // Ugyanaz az ütem, mint a szélvédő árnyalójában.
    const t = ((time.value / 1.9) % 1) * 2, sweep = Math.PI * (0.03 + 0.6 * (t < 1 ? t : 2 - t));
    for (const w of this.wipers) w.rotation.z = sweep;
    this.wheel.rotation.z = -pose.steer * 2.2;
    const wheelSpeed = pose.speed * 3.6 + pose.spin * 38, key = Math.round(wheelSpeed) + Math.round(pose.rev * 40) * 1000;
    if (key === this.shown || !this.gauges) return;
    this.shown = key;
    const context = this.gauges.canvas.getContext('2d');
    if (!context) return;
    drawGauges(context, wheelSpeed, pose.rev);
    this.gauges.texture.needsUpdate = true;
  }
}

/** A kormány az utastér fényeit kapja, de forog: a pontjait a tengely mátrixa viszi az utastérbe. */
function wheelMaterial(column: Matrix4): ShaderMaterial {
  const m = interior();
  m.uniforms = { column: { value: column.clone() } };
  m.vertexShader = 'uniform mat4 column; attribute vec3 color; varying vec3 vColor, vAt, vN; void main() { vColor = color; vAt = (column * vec4(position, 1.0)).xyz; vN = mat3(column) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  return m;
}

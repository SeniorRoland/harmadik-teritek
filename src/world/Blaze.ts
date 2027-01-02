import {
  AdditiveBlending, BoxGeometry, BufferGeometry, type Camera, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, MathUtils, Matrix4, Mesh,
  MeshStandardMaterial, type Object3D, PlaneGeometry, Points, Quaternion, ShaderMaterial, Vector3,
} from 'three';
import { ATTIC, BLAZE as B, CHAPTER5, HOUSE, ROOMS, STRUCTURE } from '../config';
import { CapsuleCollider } from '../player/CapsuleCollider';
import { BLAZE_ROOMS, blazeValues, ROOM_FLOATS, roomOffset } from '../render/blaze';
import { smokeBase } from '../story/chapter5/smoke';
import { isGoingDown, RESCUED, type Rescued } from '../story/chapter5/types';
import { boxesGeometry } from './boxes';
import type { Collapse } from './Collapse';
import { createFlames, type FireUniforms, flicker, SMOKY_GLSL, smokyUniform } from './Fire';
import { NOISE_GLSL } from './noise';
import { seeded } from './random';
import { LOFT, OUTSIDE } from './rooms';

type Burning = { density: number; soot: number; embers: number; lights: readonly (readonly [number, number, number, number])[] };
type Sheet = readonly [number, number, number, number, number];
type EmberDef = { at: readonly [number, number, number]; box: readonly [number, number, number]; count: number; rise: number; life: number; size: number };

/** A helyiségek doboza a falak közepéig; a padlásé a födémtől a gerincig. */
const SEAM = 0.06, RIDGE = HOUSE.ceiling + STRUCTURE.slab + ATTIC.ridge;
const BOXES = [...ROOMS.map((r) => ({ id: r.id as string, x0: r.x0 - SEAM, x1: r.x1 + SEAM, z0: r.z0 - SEAM, z1: r.z1 + SEAM, y0: -SEAM, y1: HOUSE.ceiling })),
  { id: LOFT, x0: 0, x1: HOUSE.width, z0: 0, z1: HOUSE.depth, y0: HOUSE.ceiling, y1: RIDGE }];

/** Lángnyelvek a néző felé forduló lapokon: egy csoport egyetlen rajzolás. */
function createSheets(uniforms: FireUniforms, sheets: readonly Sheet[], grown: { value: number } = { value: 1 }): Mesh {
  const geometry = new InstancedBufferGeometry(), plane = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('uv', plane.getAttribute('uv'));
  geometry.setAttribute('at', new InstancedBufferAttribute(Float32Array.from(sheets.flatMap(([x, y, z]) => [x, y, z])), 3));
  geometry.setAttribute('size', new InstancedBufferAttribute(Float32Array.from(sheets.flatMap(([, , , w, h], i) => [w, h, (i * 0.618 + 0.13) % 1])), 3));
  geometry.instanceCount = sheets.length;
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...uniforms, ...smokyUniform(), grown },
    vertexShader: /* glsl */ `
      uniform float grown; attribute vec3 at, size; varying vec2 vUv; varying vec3 vSize, vWorld;
      void main() {
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - at));
        vUv = uv; vSize = size;
        vWorld = at + side * position.x * size.x * 1.5 + vec3(0.0, position.y * size.y * 1.15 * grown, 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float time, brightness; varying vec2 vUv; varying vec3 vSize, vWorld;
      ${NOISE_GLSL}
      ${SMOKY_GLSL}
      void main() {
        float seed = vSize.z * 61.0, up = vUv.y * 1.15, x = (vUv.x * 2.0 - 1.0) * 1.5, t = time * (0.85 + 0.3 * vSize.z);
        vec2 p = vec2(x * vSize.x, up * vSize.y);
        // A láng alul áll, feljebb egyre jobban sodródik, és nyelvekre szakad.
        x += (fbm(vec2(p.x * 1.4 + seed, p.y * 1.5 - t * 1.9)) - 0.5) * 1.5 * up + (vnoise(vec2(p.x * 5.0 + seed, p.y * 4.5 - t * 4.2)) - 0.5) * 0.4 * up;
        float tall = 0.5 + 0.75 * vnoise(vec2(x * vSize.x * 2.6 + seed, t * 0.8)) * (1.0 - 0.3 * x * x);
        float n = fbm(vec2(x * vSize.x * 4.6 + seed * 1.7, p.y * 2.5 - t * 3.3));
        float heat = clamp((1.0 - pow(abs(x), 1.6) * (0.85 + 0.4 * up) - up / tall * 0.85) * 1.3 + (n - 0.52) * 2.1, 0.0, 1.0);
        heat *= smoothstep(0.0, 0.05, up) * smoothstep(1.15, 0.95, up) * smoothstep(1.5, 1.2, abs(x));
        vec3 c = mix(vec3(0.42, 0.04, 0.0), vec3(1.15, 0.26, 0.005), smoothstep(0.04, 0.45, heat));
        c = mix(c, vec3(2.2, 0.85, 0.05), smoothstep(0.5, 1.0, heat));
        float a = smoothstep(0.02, 0.5, heat);
        gl_FragColor = smoky(vec4(c * a * brightness, a * 0.7), vWorld);
      }`,
    transparent: true, premultipliedAlpha: true, depthWrite: false, side: DoubleSide,
  }));
  mesh.name = 'sheets';
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  return mesh;
}

/** Felszálló, kihunyó zsarátnok. */
function createEmbers(uniforms: FireUniforms & { viewHeight: { value: number } }, { at, box, count, rise, life, size }: EmberDef, seed: number): Points {
  const rnd = seeded(seed), geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(Array.from({ length: count }, () => [0, 1, 2].map((i) => at[i]! + (rnd() - 0.5) * box[i]!)).flat(), 3));
  geometry.setAttribute('seed', new Float32BufferAttribute(Array.from({ length: count }, rnd), 1));
  const points = new Points(geometry, new ShaderMaterial({
    uniforms: { ...uniforms, ...smokyUniform() },
    vertexShader: /* glsl */ `
      attribute float seed; uniform float time, viewHeight; varying float vGlow; varying vec3 vWorld;
      void main() {
        float beat = time / (${life.toFixed(2)} * (0.6 + 0.8 * seed)) + seed * 57.0, t = fract(beat), turn = floor(beat) * 2.4 + seed * 40.0;
        vec3 p = position;
        p.y += t * (0.45 + 0.55 * seed) * ${rise.toFixed(2)};
        p.x += ${(rise * 0.13).toFixed(3)} * (sin(t * 6.0 + turn) * t + 1.3 * t * t * sin(turn));
        p.z += ${(rise * 0.13).toFixed(3)} * (cos(t * 5.0 + turn * 1.3) * t + 1.3 * t * t * cos(turn));
        vGlow = smoothstep(0.0, 0.08, t) * (1.0 - t * t) * (0.5 + 0.5 * fract(turn * 7.7));
        vWorld = p;
        vec4 view = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(${size.toFixed(4)} * viewHeight / max(0.2, -view.z), 1.2, 9.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vGlow; varying vec3 vWorld;
      ${SMOKY_GLSL}
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(4.2, 1.15, 0.16) * vGlow * max(0.0, 1.0 - d * d) * smoky(vec4(1.0, 1.0, 1.0, 0.0), vWorld).r, 1.0); }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false,
  }));
  points.name = 'embers';
  points.renderOrder = 2;
  points.frustumCulled = false;
  return points;
}

const BILLBOARD = (lean: number) => /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 base = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - base));
    vec3 p = base + side * position.x + vec3(${lean.toFixed(2)} * pow(uv.y, 1.4), position.y, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;

/** Füstoszlop a tető fölött: alul a tűz világítja, feljebb beleolvad az éjszakába. */
function createPlume(uniforms: FireUniforms): Mesh {
  const { x, y, z, width, height, lean, opacity, glow } = B.plume;
  const mesh = new Mesh(new PlaneGeometry(width, height, 1, 16).translate(0, height / 2, 0), new ShaderMaterial({
    uniforms, vertexShader: BILLBOARD(lean),
    fragmentShader: /* glsl */ `
      uniform float time, brightness; varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        float y = vUv.y, x = vUv.x * 2.0 - 1.0, t = time * 0.11;
        vec2 p = vec2(x * 2.1, y * 4.6 - t * 2.6);
        p += 0.9 * vec2(fbm(p * 1.3 + vec2(0.0, -t)), fbm(p * 1.3 + 7.0)) - 0.45;
        float n = fbm(p * 1.7 + 3.0), fine = fbm(p * 5.3 - t);
        float body = 1.0 - smoothstep(0.35, 1.0, abs(x + (n - 0.5) * 0.5) / mix(0.2, 0.8, pow(y, 0.6)));
        float a = body * smoothstep(0.24, 0.62, n * 0.75 + fine * 0.3) * smoothstep(0.0, 0.05, y) * pow(1.0 - y, 1.1);
        // A gomolyok alja és a tűz felőli oldala izzik.
        float lit = exp(-y * 6.5) * (0.35 + 1.5 * smoothstep(0.65, 0.3, n)) * ${glow.toFixed(2)};
        vec3 c = vec3(0.0035, 0.0034, 0.0038) * (0.5 + fine) + vec3(1.0, 0.2, 0.025) * lit * (0.55 + 0.45 * brightness);
        gl_FragColor = vec4(c, a * ${opacity.toFixed(2)});
      }`,
    transparent: true, depthWrite: false, side: DoubleSide,
  }));
  mesh.position.set(x, y, z);
  mesh.name = 'plume';
  mesh.frustumCulled = false;
  return mesh;
}

/** Derengés az égen a tűz körül. */
function createHalo(uniforms: FireUniforms): Mesh {
  const { x, y, z, radius, level } = B.halo;
  const mesh = new Mesh(new PlaneGeometry(radius * 2, radius * 2), new ShaderMaterial({
    uniforms, vertexShader: BILLBOARD(0),
    fragmentShader: `uniform float brightness; varying vec2 vUv; void main() { float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.27, 0.06) * brightness * ${level.toFixed(3)} * pow(max(0.0, 1.0 - d), 2.2), 1.0); }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  mesh.position.set(x, y, z);
  mesh.name = 'halo';
  mesh.frustumCulled = false;
  return mesh;
}

/** Leszakadt, elszenesedett gerendák. A parázs a közeli tűztől kerül rájuk, a felületek árnyalójában. */
function createBeams(): InstancedMesh {
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1, 1, 12, 1), new MeshStandardMaterial({ color: 0x17120e, roughness: 1, name: 'charred' }), B.beams.length);
  const up = new Vector3(0, 1, 0), from = new Vector3(), to = new Vector3(), along = new Vector3(), turn = new Quaternion(), size = new Vector3(), m = new Matrix4();
  B.beams.forEach(([a, b, thick], i) => {
    from.fromArray(a); to.fromArray(b);
    along.copy(to).sub(from);
    size.set(thick, along.length(), thick);
    mesh.setMatrixAt(i, m.compose(from.lerp(to, 0.5), turn.setFromUnitVectors(up, along.normalize()), size));
  });
  mesh.name = 'beams';
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

type GroupId = 'living' | 'study' | 'attic' | 'later' | 'roof' | 'hall' | 'falling' | `hole:${Rescued}` | `burst:${Rescued}`;
const HOLES = { diary: 'holeDiary', envelope: 'holeEnvelope', album: 'holeAlbum' } as const;

/** A tűz az 5. fejezetben: lángok, zsarátnok, füst, korom, és ami elzárja az utat. */
export class Blaze {
  readonly object = new Group();
  /** Csökkentett villódzás. */
  steady = false;
  readonly uniforms = { time: { value: 0 }, brightness: { value: 1 }, viewHeight: { value: 1 } };
  private readonly groups = new Map<GroupId, Group>();
  private readonly beams = createBeams();
  private readonly order = BOXES.map((box, i) => ({ box, i, away: 0 }));
  private readonly walls = { always: wall(B.barriers.always), loft: wall(B.barriers.loft), later: wall(B.barriers.later) };
  private time = 0;
  /** A beszakadt födém lyukaiból ennyire magasan csap föl a láng; a padlás tüze közben. */
  private readonly grown = { value: 0 };
  private readonly loft = { density: 0, soot: 0, embers: 0, lights: [[0, 0, 0, 0], [0, 0, 0, 0]] as [number, number, number, number][] };
  /** Méréshez: a füst nélkül mennyi idő egy képkocka. */
  smoky = true;

  constructor() {
    this.object.name = 'blaze';
    const { uniforms } = this, group = (id: GroupId, ...parts: Object3D[]) => { const g = new Group(); g.name = `blaze:${id}`; g.add(...parts); this.groups.set(id, g); this.object.add(g); };
    const volumes = (list: readonly { x: number; y: number; z: number; size: readonly [number, number, number] }[]) => list.map(({ x, y, z, size: [width, height, depth] }) => {
      const mesh = createFlames(uniforms, { width, height, depth }, true);
      // A láng doboza X mentén a mélység, Z mentén a szélesség: negyed fordulattal áll a fal mellé.
      mesh.position.set(x, y, z);
      mesh.rotation.y = Math.PI / 2;
      return mesh;
    });
    const { sheets: s, volumes: v, embers: e } = B;
    group('living', ...volumes(v.living), createSheets(uniforms, s.living), createEmbers(uniforms, e.living, 5));
    group('study', ...volumes(v.study), createSheets(uniforms, s.study));
    group('hall', createEmbers(uniforms, e.hall, 6));
    group('attic', ...volumes(v.attic), createSheets(uniforms, s.attic), createEmbers(uniforms, e.attic, 7));
    group('later', ...volumes(v.later), createSheets(uniforms, s.later), createEmbers(uniforms, e.later, 8));
    const { burst, drift, falling } = B;
    group('falling', createEmbers(uniforms, falling, 10));
    RESCUED.forEach((id, i) => {
      const [x0, x1, z0, z1] = CHAPTER5.collapse.zones[id].hole, at = [(x0 + x1) / 2, ATTIC.rise - 0.2, (z0 + z1) / 2] as const, box = [x1 - x0, 0.3, z1 - z0] as const;
      group(`hole:${id}`, createSheets(uniforms, s[HOLES[id]], this.grown), createEmbers(uniforms, { ...drift, at, box }, 11 + i));
      group(`burst:${id}`, createEmbers(uniforms, { ...burst, at, box }, 14 + i));
    });
    group('roof', createHalo(uniforms), createPlume(uniforms), createSheets(uniforms, s.roof), createEmbers(uniforms, e.roof, 9));
    this.object.add(this.beams);
    this.object.visible = false;
  }

  /** Ami a játékos útjában ég a lépésben. */
  barriers(beat: string): CapsuleCollider[] {
    const { always, loft, later } = this.walls;
    return isGoingDown(beat) || beat === 'end' ? [always, loft, later] : [always, loft];
  }

  /** Mindent megmutat, hogy a fekete kép alatt minden árnyaló elkészüljön. */
  showAll(): void { for (const g of this.groups.values()) g.visible = true; this.beams.visible = true; }

  /** Képkockánként, a kamera beállítása után. `place`: a helyiség, ahol a szem van; `phone`: ég-e a telefon. */
  update(dt: number, camera: Camera, viewHeight: number, beat: string, place: string, phone: boolean, collapse?: Collapse): void {
    this.time += this.steady ? dt * B.calm : dt;
    const { time, steady, uniforms } = this, v = blazeValues, later = isGoingDown(beat) || beat === 'end', up = place === LOFT, out = place === OUTSIDE;
    uniforms.time.value = time;
    uniforms.viewHeight.value = viewHeight;
    uniforms.brightness.value = B.brightness * (steady ? 1 : flicker(time));
    const show = (id: GroupId, on: boolean) => { this.groups.get(id)!.visible = on; };
    show('living', !up); show('study', !up && !out); show('hall', !up && !out); show('attic', up); show('later', later && !up); show('roof', out);
    this.beams.visible = !up;
    const { tilt, fall, burst, lost } = CHAPTER5.collapse, since = collapse?.since ?? -1, open = collapse?.open ?? 0;
    show('falling', up && since > tilt - 0.4 && since < lost);
    for (const id of RESCUED) { const gone = up && since >= fall && collapse!.fallen.includes(id); show(`hole:${id}`, gone); show(`burst:${id}`, gone && since < fall + burst); }
    this.grown.value = open;
    this.burnLoft(collapse, open);
    const glow = (i: number) => (steady ? 1 : flicker(time + i * 7.7));
    v[0] = 1; v[1] = time; v[2] = phone ? B.phone : 0; v[3] = B.outside.embers;
    light(v, 4, B.outside.roof, out ? glow(1) : 0);
    light(v, 8, B.outside.window, glow(2));
    // A közelebbi helyiség füstje takarja a távolabbit: a szemtől mért sorrendben kell összeadni.
    const { x, y, z } = camera.position;
    for (const o of this.order) { const { box: b } = o; o.away = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1), Math.max(b.z0 - z, 0, z - b.z1)); }
    this.order.sort(nearer);
    const bases: Readonly<Record<string, Readonly<Record<string, number>>>> = CHAPTER5.smoke, table = bases[beat] ?? CHAPTER5.smoke.hall;
    let n = 0;
    for (const o of this.order) {
      const { box: b } = o;
      if (n === BLAZE_ROOMS || unseen(place).includes(b.id)) continue;
      const at = roomOffset(n++), own = b.id === LOFT ? this.loft : burning(b.id, later);
      v[at] = b.x0; v[at + 1] = b.y0; v[at + 2] = b.z0;
      v[at + 3] = (b.id === LOFT ? HOUSE.ceiling + STRUCTURE.slab : 0) + (b.id === LOFT && open > 0 ? loftSmoke(open) : table[b.id] ?? table['living'] ?? 1);
      v[at + 4] = b.x1; v[at + 5] = b.y1; v[at + 6] = b.z1;
      v[at + 7] = this.smoky ? own.density : 1e-4;
      light(v, at + 8, own.lights[0]!, glow(o.i * 2 + 3));
      light(v, at + 12, own.lights[1]!, glow(o.i * 2 + 4));
      v[at + 16] = own.soot; v[at + 17] = own.embers;
    }
    // Ami üresen maradt, az sehol sincs.
    for (; n < BLAZE_ROOMS; n++) v.fill(0, roomOffset(n), roomOffset(n) + ROOM_FLOATS);
  }

  /** A padlás tüze: a beszakadás után sűrűbb a füst, és a feljáróhoz közelebbi lyuk is világít. */
  private burnLoft(collapse: Collapse | undefined, open: number): void {
    const { loft } = this, { density, soot, embers, lights: [corner, roof] } = B.rooms.attic, { zones, light: level, density: thick } = CHAPTER5.collapse, last = collapse?.fallen.at(-1);
    loft.density = MathUtils.lerp(density, thick, open); loft.soot = soot; loft.embers = embers;
    for (let i = 0; i < 4; i++) { loft.lights[0]![i] = corner![i]!; loft.lights[1]![i] = roof![i]!; }
    if (!last || open === 0) return;
    const [x0, x1, z0, z1] = zones[last].hole, two = loft.lights[1]!;
    two[0] = (x0 + x1) / 2; two[1] = ATTIC.rise + 0.35; two[2] = (z0 + z1) / 2; two[3] = level * open;
  }

  /** Kialszik: a fejezeten kívül egyik felület sem látja. */
  stop(): void { this.object.visible = false; blazeValues.fill(0); }
  start(): void { this.object.visible = true; }

  dispose(): void {
    this.stop();
    this.object.removeFromParent();
    this.object.traverse((o) => { if (o instanceof Mesh || o instanceof Points) { o.geometry.dispose(); (o.material as ShaderMaterial).dispose(); } });
    this.beams.dispose();
  }
}

/** Melyik helyiség nem látszik innen: egyszerre hat fér az értékek közé. Kintről a padlás is az: a tető külsejét a kinti fény éri. */
const UP = ROOMS.map((r) => r.id).filter((id) => id !== 'hall'), OUT = [LOFT, 'bath', 'pantry'], HALL = ['bath', 'pantry'], REST = [LOFT, 'study'];
const unseen = (place: string): readonly string[] => (place === LOFT ? UP : place === OUTSIDE ? OUT : place === 'hall' || place === 'living' ? HALL : REST);
/** A füst alja a padláson a beszakadás után: lejjebb ereszkedik. */
export const loftSmoke = (open: number): number => MathUtils.lerp(smokeBase('attic', LOFT)!, smokeBase('down', LOFT)!, open);
const nearer = (a: { away: number }, b: { away: number }) => a.away - b.away;
const wall = (list: readonly { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }[]) => new CapsuleCollider(boxesGeometry(list.map((b) => ({ ...b }))));
function burning(room: string, later: boolean): Burning {
  const rooms = B.rooms as Readonly<Record<string, Burning>>, after = B.later as Readonly<Record<string, Burning>>;
  return (later ? after[room] : undefined) ?? rooms[room]!;
}
function light(v: Float32Array, at: number, [x, y, z, strength]: readonly [number, number, number, number], level: number): void { v[at] = x; v[at + 1] = y; v[at + 2] = z; v[at + 3] = strength * level; }

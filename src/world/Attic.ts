import { type BufferGeometry, type Camera, CanvasTexture, Color, DoubleSide, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, PlaneGeometry, type SpotLight, SRGBColorSpace, type Texture, Vector2, Vector3, Vector4 } from 'three';
import { ATTIC as A, BLAZE, CHAPTER5, HOUSE, LADDER, LIGHTS, PROBES, ROOMS } from '../config';
import { MODELS, type ModelId } from '../core/assetManifest';
import { RESCUED } from '../story/chapter5/types';
import { LOFT_MODELS, type LoftModel, loftModelBox } from './atticLayout';
import { AtticAir } from './AtticAir';
import { dusty, loftMaterial } from './atticMaterials';
import { furnishAttic } from './atticPieces';
import { atticFrame, atticShell } from './atticShell';
import { atticWebs } from './atticWebs';
import { boxesGeometry } from './boxes';
import { type LoftKind, LoftKit } from './decor/LoftKit';
import { fitModel } from './fitModel';
import { createAlbum, createDiaryBook } from './keepsakes';
import { LockBox } from './LockBox';
import { NOISE_GLSL } from './noise';
import type { Surfaces } from './surfaces';

const LIT_ROOMS = ROOMS.filter((r) => r.accessible), f = (v: number) => v.toFixed(4);

/** A por, a letaposott ösvény, és a deszkák közt felszűrődő fény: helyiségenként a lenti lámpa szerint. */
function plankFloor(material: MeshStandardMaterial, glow: { value: Vector3[] }, lamp: LampBelow, holes: { value: Vector4[] }, fallen: { value: number[] }): void {
  const rooms = { value: LIT_ROOMS.map((r) => new Vector4(r.x0, r.x1, r.z0, r.z1)) }, n = LIT_ROOMS.length, path = A.path;
  material.onBeforeCompile = (shader) => {
    shader.uniforms['lofts'] = rooms;
    shader.uniforms['loftGlow'] = glow;
    Object.assign(shader.uniforms, lamp, { holes, fallen });
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec3 vLoft;\nvoid main() {\nvLoft = position;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', /* glsl */ `
      varying vec3 vLoft;
      uniform vec4 lofts[${n}];
      uniform vec3 loftGlow[${n}];
      uniform vec4 lampAt, lampRoom;
      uniform vec2 lampAim;
      uniform vec3 lampColor;
      uniform vec4 holes[3];
      uniform float fallen[3];
      ${NOISE_GLSL}
      float toPath(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
      void main() {`)
      .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
        // A beszakadt födém: soronként máshol tört el a deszka, a vége elszenesedett.
        float row = floor(vLoft.z / ${f(A.plank)}), brink = 9.0;
        vec2 broken = ${f(CHAPTER5.collapse.jag)} * fract(sin(row * vec2(12.9, 78.2)) * 437.5);
        for (int i = 0; i < 3; i++) {
          vec2 gap = max(vec2(holes[i].x, holes[i].z) + vec2(broken.x, 0.0) - vLoft.xz, vLoft.xz - vec2(holes[i].y, holes[i].w) + vec2(broken.y, 0.0));
          brink = min(brink, mix(9.0, max(gap.x, gap.y), fallen[i]));
        }
        if (brink < 0.0) discard;
        diffuseColor.rgb *= smoothstep(-0.05, 0.3, brink);
        float walked = min(${path.slice(1).map((b, i) => `toPath(vLoft.xz, vec2(${f(path[i]![0])}, ${f(path[i]![1])}), vec2(${f(b[0])}, ${f(b[1])}))`).reduce((a, b) => (a ? `min(${a}, ${b})` : b), '')}, 9.0);
        float speck = vnoise(vLoft.xz * 7.0) * 0.6 + vnoise(vLoft.xz * 23.0) * 0.4;
        float dust = smoothstep(${f(A.pathWidth * 0.55)}, ${f(A.pathWidth * 1.35)}, walked + (speck - 0.5) * 0.22) * (0.55 + 0.35 * speck);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.155, 0.15, 0.14), dust);`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        float rows = vLoft.z / ${f(A.plank)}, off = abs(rows - floor(rows + 0.5)) * ${f(A.plank)}, soft = fwidth(vLoft.z);
        // Távolról a rés vékonyabb egy képpontnál: szélesebb, de annyival halványabb csík.
        float slot = (1.0 - smoothstep(${f(A.gap / 2)}, ${f(A.gap / 2)} + soft, off)) * ${f(A.gap)} / (${f(A.gap)} + soft);
        slot *= 0.35 + 0.65 * smoothstep(0.35, 0.6, vnoise(vec2(vLoft.x * 1.7, floor(rows + 0.5) * 7.3)));
        vec3 through = normalize(cameraPosition - vec3(vLoft.x, ${f(A.rise)}, vLoft.z));
        slot *= max(0.0, 1.0 - 0.3 * abs(through.z) / max(through.y, 0.05));
        vec3 below = vec3(0.0);
        for (int i = 0; i < ${n}; i++) below += loftGlow[i] * step(lofts[i].x, vLoft.x) * step(vLoft.x, lofts[i].y) * step(lofts[i].z, vLoft.z) * step(vLoft.z, lofts[i].w);
        // Az álarcos lámpája: fénykör a lába körül, és a kéve, ahogy előreveti. Csak abban a szobában, ahol jár.
        vec2 off2 = vLoft.xz - lampAt.xy;
        float away = length(off2), ahead = dot(off2, lampAim) / max(away, 1e-3);
        float pool = exp(-away * away / ${f(A.lampBelow.radius ** 2)}) + 0.55 * smoothstep(0.55, 0.95, ahead) * exp(-away / ${f(A.lampBelow.reach)});
        pool *= step(lampRoom.x, vLoft.x) * step(vLoft.x, lampRoom.y) * step(lampRoom.z, vLoft.z) * step(vLoft.z, lampRoom.w);
        below += lampColor * lampAt.w * pool;
        totalEmissiveRadiance += below * slot + vec3(5.0, 0.8, 0.05) * smoothstep(0.035, 0.0, brink);
        diffuseColor.rgb *= 1.0 - 0.85 * slot;`);
  };
  material.customProgramCacheKey = () => 'attic-floor';
}

interface LampBelow { [name: string]: { value: Vector4 | Vector2 | Color }; lampAt: { value: Vector4 }; lampRoom: { value: Vector4 }; lampAim: { value: Vector2 }; lampColor: { value: Color } }

/** A biléta: sárgaréz lap a 214-es számmal. */
function tagTexture(): CanvasTexture {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!;
  canvas.width = canvas.height = 128;
  g.fillStyle = '#a8884a'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#6b5228'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#2b200e'; g.font = '700 52px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('214', 64, 68);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

/** A 3. fejezet padlása a födém fölött. Csak akkor látszik, ha a játékos fent van, vagy a nyitott feljárón át fellát. */
export class Attic {
  readonly object = new Group();
  readonly box: LockBox;
  readonly air = new AtticAir();
  private readonly materials: MeshStandardMaterial[] = [];
  private readonly shell: MeshStandardMaterial[] = [];
  /** Tárgyanként közös, porlepte anyagok. */
  private readonly kinds = new Map<LoftKind, MeshStandardMaterial>();
  private readonly webs: Mesh<BufferGeometry, MeshStandardMaterial>;
  private readonly waiting = new Map<LoftModel, Mesh<BufferGeometry, MeshStandardMaterial>>();
  private readonly sway = { value: 0 };
  private readonly glow = { value: LIT_ROOMS.map(() => new Vector3()) };
  /** Az álarcos lámpája lentről: hely (x, z) és erő, a szobája, és merre világít. */
  private readonly lamp: LampBelow = { lampAt: { value: new Vector4() }, lampRoom: { value: new Vector4() }, lampAim: { value: new Vector2(0, 1) }, lampColor: { value: new Color(A.lampBelow.color) } };
  private readonly warm = new Color(A.glow.color);
  private readonly tag: Mesh<PlaneGeometry, MeshStandardMaterial>;
  /** A családi album a ládán, és a napló a karosszéken. */
  readonly album: Group;
  private readonly seated: Group;
  /** Hol szakadt be a födém, a menthető tárgyak sorrendjében (0 vagy 1). */
  readonly fallen = { value: RESCUED.map(() => 0) };
  private readonly holes = { value: RESCUED.map((id) => new Vector4(...CHAPTER5.collapse.zones[id].hole)) };
  /** Lent ég a ház: a réseken a tűz fénye jön át. */
  burning = false;

  constructor(surfaces: Surfaces) {
    this.object.name = 'attic';
    this.object.position.y = A.rise;
    this.object.visible = false;
    const boards = surfaces.variant('planks', 0xd8cfc4), floor = surfaces.variant('planks', 0xffffff), brick = surfaces.variant('brick', 0x82786f);
    plankFloor(floor, this.glow, this.lamp, this.holes, this.fallen);
    boards.shadowSide = floor.shadowSide = DoubleSide;
    for (const { name, geometry } of atticShell()) this.add(geometry, name === 'floor' ? floor : boards, `attic:${name}`);
    this.shell.push(boards, floor);

    const { chimney, smoker } = A, door = { x: (smoker.x0 + smoker.x1) / 2, w: 0.42, h: 0.62, y: 0.36 };
    this.add(boxesGeometry([{ ...chimney, y0: 0, y1: A.ridge }, { ...smoker, y0: 0, y1: smoker.height }, { ...smoker, x0: smoker.x0 - 0.02, x1: smoker.x1 + 0.03, z0: smoker.z0 - 0.03, y0: smoker.height, y1: smoker.height + 0.07 }]), brick, 'attic:brick');

    const kit = new LoftKit(214), rnd = kit.rnd, use = (kind: LoftKind) => {
      const known = this.kinds.get(kind) ?? loftMaterial(surfaces, kind);
      this.kinds.set(kind, known);
      return known;
    };
    kit.at({ x: 0, z: 0, yaw: 0 });
    for (const b of atticFrame()) kit.bar('timber', b.from, b.to, b.width, b.depth, new Color(0xffffff).multiplyScalar(0.72 + rnd() * 0.38).getHex(), A.worn);
    // A füstölő vasajtaja a gerinc felé néz: pántok, szegek, retesz.
    const z = smoker.z0, x0 = door.x - door.w / 2, x1 = door.x + door.w / 2;
    kit.box('iron', x0, x1, door.y, door.y + door.h, z - 0.018, z + 0.01, 0x8c8680);
    for (const y of [door.y + 0.1, door.y + door.h - 0.14]) { kit.box('iron', x0 - 0.05, x1 - 0.06, y, y + 0.035, z - 0.026, z - 0.016, 0x6c6762); kit.nails([x0 - 0.03, y + 0.017, z - 0.026], [x1 - 0.09, y + 0.017, z - 0.026], 5); }
    kit.box('iron', x1 - 0.05, x1 + 0.05, door.y + door.h / 2, door.y + door.h / 2 + 0.025, z - 0.034, z - 0.018, 0xb4aca4);
    this.window(kit);
    this.hatch(kit);
    furnishAttic(kit);
    for (const [kind, geometry] of kit.merged()) this.add(geometry, use(kind), `attic:${kind}`);

    this.reserve();

    this.webs = new Mesh(atticWebs(), this.webMaterial());
    this.webs.name = 'attic:webs';
    this.webs.visible = false;
    // Árnyék nélkül a földszinti tűz és lámpa átsütne rá.
    this.webs.receiveShadow = true;
    this.webs.renderOrder = 2;
    this.materials.push(this.webs.material);
    this.box = new LockBox(use);
    this.album = createAlbum(use);
    this.seated = createDiaryBook(use);
    for (const [object, at] of [[this.album, A.album], [this.seated, A.seat]] as const) { object.position.set(at.x, at.y, at.z); object.rotation.y = MathUtils.degToRad(at.yaw); }
    this.layDiary('box');
    for (const m of this.kinds.values()) if (!this.materials.includes(m)) this.materials.push(m);

    const { helmet } = A;
    this.tag = new Mesh(new PlaneGeometry(0.044, 0.044), new MeshStandardMaterial({ roughness: 0.4, metalness: 0.3 }));
    this.tag.rotation.y = Math.PI;
    this.tag.position.set(helmet.x - 0.1, helmet.y + 0.03, helmet.z - 0.166);
    this.tag.name = 'tag';
    this.materials.push(this.tag.material, ...this.box.materials);
    this.object.add(this.tag, this.box.object, this.album, this.seated, this.webs, this.air.object);
  }

  /** Pókháló: vékony, átlátszó, a széle meg-meglibben a huzatban. */
  private webMaterial(): MeshStandardMaterial {
    const material = new MeshStandardMaterial({ roughness: 1, transparent: true, depthWrite: false, side: DoubleSide, opacity: A.webs.opacity });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute float sway;\nuniform float webTime;\nvoid main() {')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += vec3(sin(webTime * 1.1 + position.x * 3.0), 0.3 * sin(webTime * 0.7 + position.z * 5.0), sin(webTime * 0.9 + position.x * 2.0 + position.y * 4.0)) * sway * ${f(A.webs.sway)};`);
      shader.uniforms['webTime'] = this.sway;
    };
    material.customProgramCacheKey = () => 'attic-webs';
    return material;
  }

  private add(geometry: BufferGeometry, material: MeshStandardMaterial, name: string): void {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    if (!this.materials.includes(material)) this.materials.push(material);
    this.object.add(mesh);
  }

  /** Kis oromablak, mögötte a holdfényes ég. */
  private window(kit: LoftKit): void {
    const { z, y, width: w, height: h } = A.window, x = HOUSE.width, t = 0.045, frame = 0xb0a08c;
    for (const s of [-1, 1]) {
      kit.boxOf('timber', { x0: x - 0.03, x1: x + 0.05, y0: y - h / 2 - t, y1: y + h / 2 + t, z0: z + s * (w / 2 + t / 2) - t / 2, z1: z + s * (w / 2 + t / 2) + t / 2 }, frame);
      kit.boxOf('timber', { x0: x - 0.03, x1: x + 0.05, y0: y + s * (h / 2 + t / 2) - t / 2, y1: y + s * (h / 2 + t / 2) + t / 2, z0: z - w / 2, z1: z + w / 2 }, frame);
    }
    kit.boxOf('timber', { x0: x - 0.005, x1: x + 0.03, y0: y - h / 2, y1: y + h / 2, z0: z - 0.012, z1: z + 0.012 }, frame);
    kit.boxOf('timber', { x0: x - 0.005, x1: x + 0.03, y0: y - 0.012, y1: y + 0.012, z0: z - w / 2, z1: z + w / 2 }, frame);
    const sky = new Mesh(new PlaneGeometry(w, h).rotateY(-Math.PI / 2).translate(x + 0.04, y, z), new MeshBasicMaterial({ color: new Color(A.moon.color).multiplyScalar(A.moon.level), fog: false }));
    sky.name = 'attic:sky';
    this.object.add(sky);
  }

  /** A nyílás: a födém széle és a létra felső vége, amelybe kapaszkodni lehet. */
  private hatch(kit: LoftKit): void {
    const { x0, x1, z0, z1 } = A.hatch, t = 0.04, depth = A.rise - HOUSE.ceiling, wood = 0xc8ae90, { width: w, thickness } = LADDER, x = (x0 + x1) / 2;
    for (const [a, b] of [[x0 - t, x0], [x1, x1 + t]] as const) kit.boxOf('timber', { x0: a, x1: b, y0: -depth, y1: 0.05, z0: z0 - t, z1: z1 + t }, wood);
    for (const [a, b] of [[z0 - t, z0], [z1, z1 + t]] as const) kit.boxOf('timber', { x0, x1, y0: -depth, y1: 0.05, z0: a, z1: b }, wood);
    for (const s of [-1, 1]) kit.bar('timber', [x + s * w / 2, 0.32, z0 + 0.02], [x + s * w / 2, -depth, z0 + 0.05], thickness * 1.6, 0.06, LADDER.tones.rail, 0.002);
  }

  /** Hol van a napló: a ládikában, a karosszéken, vagy Daninál. */
  layDiary(where: 'box' | 'chair' | undefined): void {
    this.box.holdDiary(where !== 'box');
    this.seated.visible = where === 'chair';
  }

  /** A lenti lámpák fénye a résekben és a feljáró fölötti porban. */
  showBelow(lit: ReadonlySet<string>): void {
    const { color: [red, green, blue], level: fire, rooms } = BLAZE.gaps;
    LIT_ROOMS.forEach((r, i) => {
      if (this.burning) { this.glow.value[i]!.set(red, green, blue).multiplyScalar(fire * ((rooms as Readonly<Record<string, number>>)[r.id] ?? 0)); return; }
      // A nappaliban a tűz és a karácsonyfa akkor is ad fényt, ha a lámpa nem ég.
      const level = (lit.has(r.id) ? 1 : 0) + (r.id === LIGHTS.lamp.room ? 0.3 : 0);
      this.glow.value[i]!.set(this.warm.r, this.warm.g, this.warm.b).multiplyScalar(level * A.glow.level);
    });
    this.air.setHall(lit.has('hall') ? A.haze.hall : 0);
  }

  /** Az álarcos lámpája a deszkák alatt, a ház alaprajza szerint. `level`: 0, ha nincs ott. */
  showLamp(x: number, z: number, yaw: number, level: number): void {
    const { lampAt, lampRoom, lampAim } = this.lamp, room = LIT_ROOMS.find((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
    if (room) lampRoom.value.set(room.x0, room.x1, room.z0, room.z1);
    lampAt.value.set(x, z, 0, level * A.lampBelow.level);
    lampAim.value.set(Math.sin(yaw), Math.cos(yaw));
    this.air.setLamp(x, z, level * A.lampBelow.haze);
  }

  /** A levegő és a pókhálók mozgása; csak akkor kell, ha a padlás látszik. */
  animate(dt: number, camera: Camera, phone: SpotLight, height: number): void {
    this.sway.value += dt;
    this.air.update(dt, camera, phone, height);
  }

  setWebs(map: Texture): void {
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    this.webs.material.map = map;
    this.webs.material.needsUpdate = true;
    this.webs.visible = true;
  }

  /** Még szürke dobozként álló modellek. */
  placeholders(): LoftModel[] { return [...this.waiting.keys()]; }

  private reserve(): void {
    for (const id of LOFT_MODELS) {
      const material = new MeshStandardMaterial({ color: 0x858585, roughness: 0.85 });
      this.add(boxesGeometry([loftModelBox(id)]), material, `prop:${id}`);
      this.waiting.set(id, this.object.children.at(-1) as Mesh<BufferGeometry, MeshStandardMaterial>);
    }
  }

  /** A betöltött modell a padláson: a saját tárgyak a dobozuk helyére, a ház székéből a kiselejtezett darabok. Igaz, ha a modell csak ide kell. */
  attach(id: ModelId, model: Object3D): boolean {
    if (id === 'diningChair') this.stackChairs(model);
    const box = this.waiting.get(id as LoftModel);
    if (!box) return false;
    this.waiting.delete(id as LoftModel);
    this.object.remove(box);
    this.materials.splice(this.materials.indexOf(box.material), 1);
    box.geometry.dispose();
    box.material.dispose();
    const { size, front = 0 }: { size: readonly [number, number, number]; front?: number } = MODELS[id], place = fitModel(model, size, front), { x, y, z, yaw, tone = 1, lean = 0, matte = false }: { x: number; y: number; z: number; yaw: number; tone?: number; lean?: number; matte?: boolean } = A.models[id as LoftModel];
    place.position.set(x, y, z);
    place.rotation.set(0, MathUtils.degToRad(yaw), -MathUtils.degToRad(lean), 'YXZ');
    place.name = `attic:${id}`;
    this.age(place, new Map(), tone, matte);
    this.object.add(place);
    return true;
  }

  /** Poros, saját anyagot kap; az üveg tiszta marad, és nem vet árnyékot. */
  private age(object: Object3D, old: Map<MeshStandardMaterial, MeshStandardMaterial>, tone: number, matte = false): void {
    object.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const source = o.material as MeshStandardMaterial;
      let own = old.get(source);
      if (!own) { own = source.clone(); if (!own.transparent) dusty(own); own.color.multiplyScalar(tone); if (matte) { own.roughnessMap = null; own.roughness = 1; } old.set(source, own); this.materials.push(own); }
      o.material = own;
      o.receiveShadow = true;
      o.castShadow = !own.transparent;
    });
  }

  /** Egy szék áll, a másik fejjel lefelé rajta, a harmadik az oldalán. */
  private stackChairs(model: Object3D): void {
    const { size, front = 0 }: { size: readonly [number, number, number]; front?: number } = MODELS.diningChair, fitted = fitModel(model.clone(), size, front), { x, z } = A.clutter.chairs, seat = 0.47;
    const old = new Map<MeshStandardMaterial, MeshStandardMaterial>();
    for (const [dx, y, dz, yaw, roll] of [[-0.35, 0, 0, 24, 0], [-0.33, seat * 2 + 0.03, 0.02, -58, 180], [0.3, size[0] / 2, 0, 200, 90]] as const) {
      const copy = fitted.clone();
      copy.rotation.set(0, MathUtils.degToRad(yaw), MathUtils.degToRad(roll), 'YXZ');
      // A fekvő szék a hossza közepén fekszik.
      copy.position.set(x + dx + (roll === 90 ? size[1] / 2 - 0.2 : 0), y, z + dz);
      copy.name = 'attic:chair';
      this.age(copy, old, 0.7);
      this.object.add(copy);
    }
  }

  setLightmap(map: Texture): void {
    map.channel = 1;
    for (const m of this.shell) { m.lightMap = map; m.lightMapIntensity = A.lightRange * Math.PI; m.needsUpdate = true; }
  }

  setEnvironment(map: Texture): void {
    for (const m of this.materials) {
      if (!m.envMap) m.needsUpdate = true;
      m.envMap = map;
      m.envMapIntensity = this.shell.includes(m) ? PROBES.surfaceIntensity : A.environment;
    }
  }

  /** A feliratok képe. */
  drawLabels(): void {
    this.tag.material.map = tagTexture();
    this.tag.material.needsUpdate = true;
    this.box.drawLabels();
  }
}

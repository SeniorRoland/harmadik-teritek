import { type BufferGeometry, CanvasTexture, DoubleSide, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, NoColorSpace, PlaneGeometry, SRGBColorSpace, type Texture } from 'three';
import { CELLAR as C, PROBES, TUNNEL as T } from '../config';
import { TEXTS3 } from '../story/chapter3/texts.hu';
import { loftMaterial } from './atticMaterials';
import { furnishCellar, furnishNiche, furnishTunnel, grate } from './cellarPieces';
import { FLOOR_Y, tunnelAt, tunnelFloor } from './cellarPlan';
import { cellarShell } from './cellarShell';
import { LoftKit } from './decor/LoftKit';
import { PrintMesh } from './Footprints';
import { Glasses } from './glasses';
import { NOISE_GLSL } from './noise';
import { seeded } from './random';
import type { Surfaces } from './surfaces';
import { tunnelGround, tunnelRock, tunnelWater } from './tunnelShell';

const f = (v: number) => v.toFixed(4);

/** A telefon fénye a szűk falak közt visszaverődik: közel a játékoshoz a fénykörön kívül is dereng valami. */
const BOUNCE = { value: 0 };
export function bounced<M extends MeshStandardMaterial>(material: M, lift = 1): M {
  const { onBeforeCompile } = material, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    onBeforeCompile.call(material, shader, renderer);
    shader.uniforms['bounce'] = BOUNCE;
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform float bounce;\nvoid main() {')
      .replace('#include <roughnessmap_fragment>', `diffuseColor.rgb *= ${f(lift)};\n#include <roughnessmap_fragment>`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * bounce * (0.35 + 0.65 * abs(normalize(vViewPosition).z * normal.z)) / (1.0 + ${f(C.bounce.fall)} * dot(vViewPosition, vViewPosition));`);
  };
  material.customProgramCacheKey = () => `bounce-${lift}-${key}`;
  return material;
}

/** Nedves, foltos felület a föld alatt. `wet`: mennyire csillog; `fill`: egész halvány saját derengés. */
function damp(material: MeshStandardMaterial, key: string, wet: number, fill: number, stain = ''): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec3 vDeep;\nvoid main() {\nvDeep = position;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `varying vec3 vDeep;\n${NOISE_GLSL}\nvoid main() {`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec2 dampAt = vec2(vDeep.x + vDeep.z, vDeep.y * 1.4 + vDeep.x * 0.3);
        float dampness = smoothstep(0.42, 0.72, fbm(dampAt * 1.7) * 0.75 + vnoise(dampAt * 9.0) * 0.25);
        diffuseColor.rgb *= mix(1.0, 0.5, dampness * ${f(wet)});
        ${stain}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.24, dampness * ${f(wet)});`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${f(fill)};`);
  };
  material.customProgramCacheKey = () => `deep-${key}`;
  return material;
}
/** Salétrom a téglán, és korom-sár a fal alján. */
const SALT = /* glsl */ `
        float salt = smoothstep(0.58, 0.8, fbm(dampAt * 0.9 + 7.3)) * (0.4 + 0.6 * vnoise(dampAt * 26.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.40, 0.37), salt * 0.45);`;

/** Álló tócsák: a foltjaik széle a zajból jön, a felszínük alig remeg. */
function water(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0x0b0d0e, roughness: 0.05, transparent: true, depthWrite: false, name: 'tunnelWater' });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute vec2 along;\nvarying vec2 vAlong;\nvoid main() {\nvAlong = along;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `varying vec2 vAlong;\n${NOISE_GLSL}\nvoid main() {`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float pool = fbm(vAlong * vec2(0.75, 2.1) + 3.1) + 0.12 * smoothstep(${f(T.water.from + 3)}, ${f(T.water.from + 9)}, vAlong.x) - 0.7 * smoothstep(0.62, 0.86, abs(vAlong.y));
        diffuseColor.a = 0.86 * smoothstep(0.47, 0.53, pool) * smoothstep(${f(T.water.from)}, ${f(T.water.from + 2)}, vAlong.x);`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        vec2 ripple = vec2(vnoise(vAlong * 17.0) - vnoise(vAlong * 17.0 + 4.7), vnoise(vAlong * 21.0 + 9.1) - vnoise(vAlong * 21.0 + 2.3)) * 0.05;
        normal = normalize(normal + (viewMatrix * vec4(ripple.x, 0.0, ripple.y, 0.0)).xyz);`);
  };
  material.customProgramCacheKey = () => 'tunnel-water';
  return material;
}

/** Vaslemez tábla: lepattogzott zománc, rozsda, kézzel festett betűk. */
function signTexture(): CanvasTexture {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!, w = canvas.width = 1024, h = canvas.height = 658, rnd = seeded(1987);
  g.fillStyle = '#b9b29a'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#29261f'; g.lineWidth = 14; g.strokeRect(34, 34, w - 68, h - 68);
  g.fillStyle = '#1f1c18'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = TEXTS3['sign.text']!.split('\n');
  lines.forEach((line, i) => { g.font = `700 ${i ? 108 : 150}px 'Arial Narrow', Arial, sans-serif`; g.fillText(line, w / 2, h * (0.27 + i * 0.235), w - 130); });
  for (let i = 0; i < 1500; i++) {
    // A rozsda a szélekről és a csavarok alól terjed.
    const edge = rnd() < 0.72, x = edge ? (rnd() < 0.5 ? rnd() ** 2.4 * 0.5 : 1 - rnd() ** 2.4 * 0.5) : rnd(), y = edge && rnd() < 0.5 ? (rnd() < 0.45 ? rnd() ** 2.6 * 0.4 : 1 - rnd() ** 2.4 * 0.45) : rnd(), r = (2 + rnd() ** 3 * 26) * (edge ? 1 : 0.4);
    g.fillStyle = `rgb(${90 + rnd() * 50} ${42 + rnd() * 26} ${20 + rnd() * 16} / ${0.18 + rnd() * 0.5})`;
    g.beginPath(); g.ellipse(x * w, y * h, r, r * (0.6 + rnd()), rnd() * 3, 0, 7); g.fill();
  }
  for (const [x, y] of [[60, 60], [w - 60, 60], [60, h - 60], [w - 60, h - 60]] as const) {
    const run = g.createLinearGradient(0, y, 0, y + 190); run.addColorStop(0, 'rgb(84 40 20 / 0.85)'); run.addColorStop(1, 'rgb(84 40 20 / 0)');
    g.fillStyle = run; g.fillRect(x - 11, y, 24, 190);
    g.fillStyle = '#3a2a20'; g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill();
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** Papa krétavonásai: ötösével áthúzva, soronként négy csoport, itt-ott elkenve. */
function chalkTexture(): CanvasTexture {
  const { strokes, size: [w, h], color } = C.chalk, canvas = document.createElement('canvas'), g = canvas.getContext('2d')!, rnd = seeded(1988), k = 1280;
  canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
  const line = (x0: number, y0: number, x1: number, y1: number, strong: number) => {
    // A kréta a tégla szemcséin megszakad.
    for (let i = 0, n = Math.round(Math.hypot(x1 - x0, y1 - y0) * 3); i < n; i++) {
      const t = i / n, bend = Math.sin(t * 3 + x0) * 3;
      g.globalAlpha = strong * (0.25 + rnd() * 0.6);
      g.fillStyle = color;
      g.fillRect(x0 + (x1 - x0) * t + bend + (rnd() - 0.5) * 11, y0 + (y1 - y0) * t + (rnd() - 0.5) * 3, 1 + rnd() * 3, 1 + rnd() * 3);
    }
  };
  const step = 44, group = 236, tall = 172;
  for (let i = 0; i < strokes; i++) {
    const five = Math.floor(i / 5), n = i % 5, x = 48 + (five % 4) * group, y = 36 + Math.floor(five / 4) * 246 + (rnd() - 0.5) * 12, strong = 0.5 + 0.5 * (i / strokes);
    if (n < 4) line(x + n * step + (rnd() - 0.5) * 8, y + rnd() * 14, x + n * step + (rnd() - 0.5) * 12, y + tall - rnd() * 14, strong);
    else line(x - 26, y + tall * 0.76, x + 3 * step + 28, y + tall * 0.2, strong);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export type MudSole = 'antal' | 'stranger';

/** A 3. fejezet pincéje és tárója a ház alatt. Csak akkor látszik, ha a játékos lent van, vagy a nyitott pinceajtón át lelát. */
export class Cellar {
  readonly object = new Group();
  /** A kibontott falon túli rész: csak lentről látszik. */
  readonly tunnel = new Group();
  readonly glasses = new Glasses();
  readonly prints: Readonly<Record<MudSole, PrintMesh>>;
  private readonly shell: MeshStandardMaterial[] = [];
  private readonly near: MeshStandardMaterial[] = [];
  private readonly deep: MeshStandardMaterial[] = [];
  private readonly sign: Mesh<PlaneGeometry, MeshStandardMaterial>;
  private readonly chalk: Mesh<PlaneGeometry, MeshStandardMaterial>;
  private lit = true;

  constructor(surfaces: Surfaces) {
    const { object, tunnel } = this;
    object.name = 'cellar';
    tunnel.name = 'tunnel';
    object.visible = tunnel.visible = false;
    const brick = damp(surfaces.variant('brick', 0xb4a59a), 'brick', 0.7, 0.004, SALT), earth = damp(surfaces.variant('mud', 0xb9a48c), 'earth', 0.25, 0.004), planks = surfaces.variant('planks', 0xa89a8a);
    for (const m of [brick, earth, planks]) m.shadowSide = DoubleSide;
    this.shell.push(brick, earth, planks);
    for (const { name, geometry } of cellarShell()) this.add(object, geometry, { brick, earth, planks }[name], `cellar:${name}`);

    const kit = new LoftKit(1944), mine = new LoftKit(1963);
    furnishCellar(kit);
    for (const [kind, geometry] of kit.merged()) this.add(object, geometry, this.keep(this.near, loftMaterial(surfaces, kind, 0.34)), `cellar:${kind}`);

    const rock = damp(surfaces.variant('rock', 0xffffff), 'rock', 0.85, T.fill), mud = damp(surfaces.variant('mud', 0xffffff), 'mud', 0.9, T.fill), pools = water();
    rock.shadowSide = DoubleSide;
    this.deep.push(rock, mud, pools);
    this.add(tunnel, tunnelRock(), rock, 'tunnel:rock');
    this.add(tunnel, tunnelGround(), mud, 'tunnel:mud');
    const flood = tunnelWater();
    flood.setAttribute('along', flood.getAttribute('uv').clone());
    this.add(tunnel, flood, pools, 'tunnel:water').castShadow = false;
    furnishTunnel(mine);
    grate(mine);
    furnishNiche(mine);
    for (const [kind, geometry] of mine.merged()) this.add(tunnel, geometry, this.keep(this.deep, loftMaterial(surfaces, kind, 0.12)), `tunnel:${kind}`);
    // Ahová már a lámpa sem ér el.
    const p = tunnelAt(T.dark - 0.05), end = new Mesh(new PlaneGeometry(3, 3), new MeshBasicMaterial({ color: 0 }));
    end.position.set(p.x, tunnelFloor(T.dark) + 1, p.z);
    end.rotation.y = p.yaw + Math.PI;
    end.name = 'tunnel:end';

    const { sign } = T, at = tunnelAt(sign.s, sign.off);
    this.sign = new Mesh(new PlaneGeometry(...sign.size), this.keep(this.deep, new MeshStandardMaterial({ color: 0xb9b29a, roughness: 0.62, metalness: 0.1, side: DoubleSide, name: 'sign' })));
    this.sign.position.set(at.x, tunnelFloor(sign.s) + sign.y, at.z);
    this.sign.rotation.set(0, at.yaw + Math.PI, MathUtils.degToRad(-2.5), 'YXZ');
    this.sign.name = 'sign';
    this.sign.castShadow = this.sign.receiveShadow = true;

    // A krétavonások a téglafalon; amíg nincs megrajzolva, nem látszik.
    const { chalk, room } = C;
    this.chalk = new Mesh(new PlaneGeometry(...chalk.size), this.keep(this.near, new MeshStandardMaterial({ roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, name: 'chalk' })));
    this.chalk.position.set(room.x1 - 0.004, FLOOR_Y + chalk.y, chalk.z);
    this.chalk.rotation.y = -Math.PI / 2;
    this.chalk.name = 'chalk';
    this.chalk.receiveShadow = true;
    this.chalk.visible = false;
    object.add(this.chalk);

    const { antal, stranger, max } = T.prints, print = (name: string) => this.keep(this.deep, new MeshStandardMaterial({ color: 0x2a211a, roughness: 0.55, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, name }));
    this.prints = { antal: new PrintMesh(max, antal.size, print('mudAntal')), stranger: new PrintMesh(max, stranger.size, print('mudStranger')) };
    this.layPrints();
    for (const m of [...this.shell, ...this.near]) bounced(m);
    for (const m of this.deep) if (m !== pools) bounced(m, m === this.sign.material ? 1 : T.lift);
    this.deep.push(this.glasses.frame, this.glasses.lens);
    tunnel.add(end, this.sign, this.glasses.object, this.prints.stranger.object, this.prints.antal.object);
  }

  private keep(list: MeshStandardMaterial[], material: MeshStandardMaterial): MeshStandardMaterial { list.push(material); return material; }

  private add(to: Group, geometry: BufferGeometry, material: MeshStandardMaterial, name: string): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  }

  /** Papa nyomai csak befelé visznek; a másiké négyszer, oda-vissza. A víznél eltűnnek. */
  private layPrints(): void {
    const { from, stride, lift, antal, stranger } = T.prints, rnd = seeded(39), until = T.water.from + 3.5, half = 0.085;
    const track = (mesh: PrintMesh, first: number, start: number, off: number, inward: boolean, wobble: number): number => {
      let n = first, side: 1 | -1 = 1;
      for (let s = start; s < until; s += stride) {
        const p = tunnelAt(s, off + (inward ? -side : side) * half + (rnd() - 0.5) * wobble);
        mesh.set(n++, { x: p.x, z: p.z, yaw: p.yaw + (inward ? Math.PI : 0) - side * 0.1 + (rnd() - 0.5) * wobble * 4, side }, tunnelFloor(s) + lift);
        side = side === 1 ? -1 : 1;
      }
      return n;
    };
    let n = 0;
    stranger.offs.forEach((off, i) => { n = track(this.prints.stranger, n, from + 0.13 + i * 0.17, off, i % 2 === 0, 0.05); });
    track(this.prints.antal, 0, from, antal.off, true, 0.015);
    this.prints.stranger.object.name = 'mudStranger';
    this.prints.antal.object.name = 'mudAntal';
  }

  setPrint(sole: MudSole, color: Texture, normal: Texture): void {
    color.colorSpace = SRGBColorSpace;
    normal.colorSpace = NoColorSpace;
    color.anisotropy = normal.anisotropy = 8;
    const { material } = this.prints[sole].object;
    (material as MeshStandardMaterial).setValues({ map: color, normalMap: normal, color: 0xffffff });
    material.needsUpdate = true;
  }

  setLightmap(map: Texture): void {
    map.channel = 1;
    for (const m of this.shell) { m.lightMap = map; m.needsUpdate = true; }
    this.showBelow(this.lit);
  }

  /** A kamra lámpája süt le a lépcsőre. */
  showBelow(lit: boolean): void {
    this.lit = lit;
    for (const m of this.shell) m.lightMapIntensity = C.lightRange * Math.PI * (lit ? 1 : C.unlit);
  }

  /** A pince, illetve a táró tükröződése. */
  setEnvironment(map: Texture, deep: boolean): void {
    for (const m of deep ? this.deep : [...this.shell, ...this.near]) {
      if (!m.envMap) m.needsUpdate = true;
      m.envMap = map;
      m.envMapIntensity = this.shell.includes(m) ? PROBES.surfaceIntensity : C.environment;
    }
  }

  /** Ég-e a telefon lámpája. */
  setPhone(lit: boolean): void { BOUNCE.value = lit ? C.bounce.level : 0; }

  /** Mennyire csillan meg a szemüveg, 0..1. */
  glint(level: number): void { this.glasses.lens.emissiveIntensity = level * T.glasses.glint; }

  drawLabels(): void {
    const { material } = this.sign;
    material.map = signTexture();
    material.color.set(T.sign.paint);
    material.needsUpdate = true;
    this.chalk.material.map = chalkTexture();
    this.chalk.material.needsUpdate = true;
    this.chalk.visible = true;
  }
}

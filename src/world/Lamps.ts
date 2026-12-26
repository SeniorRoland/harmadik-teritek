import {
  AdditiveBlending, type BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, MathUtils, Mesh, MeshStandardMaterial, type Object3D, ShaderMaterial, SpotLight, type Texture,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FOG, HOUSE, LAMP_MODEL, LIGHTS } from '../config';
import { MODELS, type ModelAsset } from '../core/assetManifest';
import { fitModel } from './fitModel';
import { showBulbs } from './bulbs';
import { boxesGeometry } from './boxes';
import { bounds, flatten, type Part } from './openings';
import { RoomMaterials } from './RoomMaterials';

const { lamp, wall } = LIGHTS;
/** A mennyezetről lógó, csak a fénytérképen világító lámpák. A fürdőé a falon van. */
const CEILING = LIGHTS.static.filter((l) => l.room !== wall.room);
const HANGING = [{ ...lamp, width: LAMP_MODEL.width }, ...CEILING.map((l) => ({ ...l, width: LAMP_MODEL.smallWidth }))];
/** Azok a helyiségek, amelyekben lámpa van. */
export const LAMP_ROOMS: readonly string[] = [...HANGING.map((l) => l.room), wall.room];

type PieceName = 'bulb' | 'inside' | 'body';

/**
 * A lámpák. Az étkezőé árnyékot vető, valós idejű fény, a többi szoba fénye a fénytérképen van,
 * azt a `LightmapMixer` kapcsolja. Itt az izzó és az ernyő belsejének izzása követi a kapcsolót.
 */
export class Lamps {
  readonly object = new Group();
  readonly light: SpotLight;
  private readonly shaft = createShaft();
  private readonly materials = new RoomMaterials(false);
  private readonly mounts: { room: string; y: number; width: number; group: Group }[];
  private glows: { room: string; material: MeshStandardMaterial; strength: number }[] = [];
  private lit: ReadonlySet<string> = new Set();
  /** Mennyire ég most minden felkapcsolt lámpa, 0..1. */
  private level = 1;
  private readonly wallMount = new Group();

  constructor() {
    this.object.name = 'lamps';
    this.mounts = HANGING.map(({ room, x, y, z, width }) => {
      const group = new Group(), half = width / 2;
      group.name = `lamp:${room}`;
      group.position.set(x, 0, z);
      const placeholder = new Mesh(
        boxesGeometry([{ x0: -half, x1: half, y0: y - LAMP_MODEL.bulbCenter * width, y1: HOUSE.ceiling, z0: -half, z1: half }]),
        new MeshStandardMaterial({ color: 0x858585, roughness: 0.6 }),
      );
      placeholder.name = 'placeholder';
      placeholder.receiveShadow = true;
      this.materials.track(room, placeholder.material);
      group.add(placeholder);
      this.object.add(group);
      return { room, y, width, group };
    });
    this.addWallLamp();
    const light = new SpotLight(lamp.color, lamp.intensity, lamp.distance, MathUtils.degToRad(lamp.angleDeg), lamp.penumbra);
    light.position.set(lamp.x, lamp.y, lamp.z);
    light.target.position.set(lamp.x, 0, lamp.z);
    light.castShadow = true;
    light.shadow.bias = -0.0006;
    light.shadow.normalBias = 0.02;
    light.shadow.camera.near = 0.1;
    this.light = light;
    this.object.add(light, light.target, this.shaft);
  }

  attach(model: Object3D): void {
    const parts = flatten(model), box = bounds(parts);
    // A közepe az origóba, az alja 0-ra kerül, a szélessége 1 lesz: innen minden arány.
    const unit = 1 / (box.max.x - box.min.x);
    for (const { geometry } of parts) {
      geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2).scale(unit, unit, unit);
    }
    const top = (box.max.y - box.min.y) * unit;
    const pieces = parts.flatMap(pieceOf);
    const shapes = new Map<string, BufferGeometry[]>();
    this.glows = this.glows.filter((g) => g.room === wall.room);
    for (const { room, y, width, group } of this.mounts) {
      const old = group.getObjectByName('placeholder') as Mesh;
      group.remove(old);
      old.geometry.dispose();
      (old.material as MeshStandardMaterial).dispose();
      // Az azonos méretű lámpák geometriája közös.
      const key = `${y}/${width}`;
      let hung = shapes.get(key);
      if (!hung) shapes.set(key, hung = pieces.map((p) => hang(p.geometry, y, width, top)));
      pieces.forEach((p, i) => {
        const mesh = new Mesh(hung[i], this.material(room, p.name, p.material as MeshStandardMaterial));
        mesh.name = p.name;
        mesh.receiveShadow = true;
        group.add(mesh);
      });
    }
    for (const p of [...parts, ...pieces]) p.geometry.dispose();
    this.show(this.lit);
  }

  /** A fali lámpa helye és szürke doboza. A csoport eleje a szoba felé néz, a háta a falon van. */
  private addWallLamp(): void {
    const [w, h, d] = MODELS.wallLamp.size, mount = this.wallMount;
    mount.name = `lamp:${wall.room}`;
    mount.position.set(wall.x, wall.y, wall.z);
    mount.rotation.y = MathUtils.degToRad(wall.yaw);
    mount.add(new Mesh(boxesGeometry([{ x0: -w / 2, x1: w / 2, y0: -h / 2, y1: h / 2, z0: 0, z1: d }]), new MeshStandardMaterial({ color: 0x858585, roughness: 0.6 })));
    this.glowWall();
    this.object.add(mount);
  }

  /** A fali lámpa modellje. Ha van benne izzónak, búrának vagy üvegnek nevezett rész, csak az világít, különben az egész. */
  attachWall(model: Object3D): void {
    const { size, front = 0 }: ModelAsset = MODELS.wallLamp, mount = this.wallMount;
    for (const old of [...mount.children]) {
      mount.remove(old);
      if (old instanceof Mesh) { old.geometry.dispose(); (old.material as MeshStandardMaterial).dispose(); }
    }
    this.glows = this.glows.filter((g) => g.room !== wall.room);
    const fitted = fitModel(model, size, front);
    fitted.position.set(0, -size[1] / 2, size[2] / 2);
    mount.add(fitted);
    this.glowWall();
    this.show(this.lit);
  }

  private glowWall(): void {
    const all: Mesh<BufferGeometry, MeshStandardMaterial>[] = [];
    this.wallMount.traverse((o) => { if (o instanceof Mesh) all.push(o as Mesh<BufferGeometry, MeshStandardMaterial>); });
    const shining = all.filter((m) => /bulb|glass|shade|globe|emiss|light/i.test(`${m.name} ${m.material.name}`));
    for (const m of all) {
      m.material = m.material.clone();
      m.receiveShadow = true;
      this.materials.track(wall.room, m.material);
      m.material.emissive.set(0);
      if (shining.length && !shining.includes(m)) continue;
      m.material.emissive.set(lamp.color);
      m.material.emissiveMap = m.material.map;
      m.material.emissiveIntensity = 0;
      this.glows.push({ room: wall.room, material: m.material, strength: wall.glow });
    }
  }

  private material(room: string, piece: PieceName, source: MeshStandardMaterial): MeshStandardMaterial {
    const m = source.clone();
    this.materials.track(room, m);
    m.emissiveMap = null;
    m.emissive.set(0);
    if (piece === 'bulb') {
      m.metalness = 0;
      m.metalnessMap = null;
      m.emissive.set(lamp.color);
      this.glows.push({ room, material: m, strength: LIGHTS.bulbGlow });
    } else if (piece === 'inside') {
      m.emissive.set(lamp.color);
      m.emissiveMap = m.map;
      this.glows.push({ room, material: m, strength: LIGHTS.shadeGlow });
    }
    return m;
  }

  /** A felsorolt helyiségek lámpája ég. A fény nem tűnik el, csak nullára csökken, így nem kell új árnyalóprogram. */
  show(lit: ReadonlySet<string>): void {
    this.lit = lit;
    showBulbs(lit, this.level);
    this.shaft.visible = lit.has(lamp.room);
    this.light.intensity = lit.has(lamp.room) ? lamp.intensity * this.level : 0;
    for (const { room, material, strength } of this.glows) material.emissiveIntensity = lit.has(room) ? strength * this.level : 0;
  }

  /** A koppanásra elhalványul minden égő lámpa. */
  setLevel(level: number): void {
    this.level = level;
    this.show(this.lit);
  }

  setEnvironment(room: string, map: Texture): void { this.materials.setEnvironment(room, map); }
}

/** A lámpa fényében látszó füst: lefelé táguló, elhaló kúp. */
function createShaft(): Mesh {
  const { top, bottom, length, strength } = FOG.shaft;
  const shaft = new Mesh(new CylinderGeometry(top, bottom, length, 40, 1, true).translate(0, -length / 2, 0), new ShaderMaterial({
    uniforms: { color: { value: new Color(lamp.color).multiplyScalar(strength) } },
    vertexShader: 'varying float vUp; varying vec3 vN, vWorld; void main() { vUp = uv.y; vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      uniform vec3 color; varying float vUp; varying vec3 vN, vWorld;
      void main() {
        vec3 eye = cameraPosition - vWorld;
        // Az asztalhoz hajolva ne legyen a néző arcában éles lap.
        float a = pow(abs(dot(normalize(vN), normalize(eye))), 2.0) * vUp * vUp * smoothstep(0.3, 1.4, length(eye));
        gl_FragColor = vec4(color * a, 1.0);
      }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  shaft.name = 'shaft';
  shaft.position.set(lamp.x, lamp.y, lamp.z);
  return shaft;
}

/** A mennyezeti lámpák ernyői a fénytérképhez: a fémernyő nem engedi át felfelé a fényt. */
export function lampShades(): BufferGeometry {
  const { smallWidth: w, bulbCenter, shadeBottom, shadeTop, neckRadius } = LAMP_MODEL;
  return mergeGeometries(CEILING.flatMap(({ x, y, z }) => {
    const bottom = y + (shadeBottom - bulbCenter) * w, top = y + (shadeTop - bulbCenter) * w;
    return [
      new CylinderGeometry(neckRadius * w, w / 2, top - bottom, 24, 1, true).translate(x, (top + bottom) / 2, z),
      new CircleGeometry(neckRadius * w, 24).rotateX(Math.PI / 2).translate(x, top, z),
    ];
  }));
}

/** Az izzót és az ernyő belsejét leválasztja a modellről; egységnyi széles, origó közepű modellt vár. */
function pieceOf({ geometry, material }: Part): { name: PieceName; geometry: BufferGeometry; material: Part['material'] }[] {
  const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal');
  const { bulbRadius, shadeTop } = LAMP_MODEL;
  const faces: Record<PieceName, number[]> = { bulb: [], inside: [], body: [] };
  for (let i = 0; i < p.count; i += 3) {
    let x = 0, y = 0, z = 0, outward = 0;
    for (let k = i; k < i + 3; k++) {
      x += p.getX(k) / 3; y += p.getY(k) / 3; z += p.getZ(k) / 3;
      outward += n.getX(k) * p.getX(k) + n.getZ(k) * p.getZ(k);
    }
    const name = y > shadeTop ? 'body' : Math.hypot(x, z) < bulbRadius ? 'bulb' : outward < 0 ? 'inside' : 'body';
    faces[name].push(i, i + 1, i + 2);
  }
  return (Object.keys(faces) as PieceName[]).filter((name) => faces[name].length).map((name) => {
    const g = geometry.clone().setIndex(faces[name]);
    const own = g.toNonIndexed();
    g.dispose();
    return { name, geometry: own, material };
  });
}

/** Méretre hozza és felakasztja: az izzó `y` magasan van, a rózsa a mennyezeten, a kettő között a zsinór nyúlik. */
function hang(source: BufferGeometry, y: number, width: number, top: number): BufferGeometry {
  const g = source.clone(), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i);
    p.setXYZ(i, p.getX(i) * width, h > LAMP_MODEL.cordMiddle ? HOUSE.ceiling - (top - h) * width : y + (h - LAMP_MODEL.bulbCenter) * width, p.getZ(i) * width);
  }
  g.computeBoundingSphere();
  return g;
}

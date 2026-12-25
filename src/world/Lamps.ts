import {
  AdditiveBlending, type BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, MathUtils, Mesh, MeshStandardMaterial, type Object3D, ShaderMaterial, SpotLight, type Texture,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FOG, HOUSE, LAMP_MODEL, LIGHTS } from '../config';
import { showBulbs } from './bulbs';
import { boxesGeometry } from './boxes';
import { bounds, flatten, type Part } from './openings';
import { RoomMaterials } from './RoomMaterials';

const { lamp } = LIGHTS;
const ALL = [{ ...lamp, width: LAMP_MODEL.width }, ...LIGHTS.static.map((l) => ({ ...l, width: LAMP_MODEL.smallWidth }))];
/** Azok a helyiségek, amelyekben lámpa van. */
export const LAMP_ROOMS: readonly string[] = ALL.map((l) => l.room);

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

  constructor() {
    this.object.name = 'lamps';
    this.mounts = ALL.map(({ room, x, y, z, width }) => {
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
    this.glows = [];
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
    showBulbs(lit);
    this.shaft.visible = lit.has(lamp.room);
    this.light.intensity = lit.has(lamp.room) ? lamp.intensity : 0;
    for (const { room, material, strength } of this.glows) material.emissiveIntensity = lit.has(room) ? strength : 0;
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
  return mergeGeometries(LIGHTS.static.flatMap(({ x, y, z }) => {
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

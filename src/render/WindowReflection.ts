import {
  AddEquation, BoxGeometry, Color, CustomBlending, CylinderGeometry, Group, HalfFloatType, HemisphereLight, Matrix4, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera,
  PlaneGeometry, PointLight, Scene, ShaderMaterial, Vector2, WebGLRenderTarget, type WebGLRenderer,
} from 'three';
import { CAMERA, HOUSE, LIGHTS, REFLECTION as R, WINDOW_MODEL, WINDOWS } from '../config';
import { MODELS } from '../core/assetManifest';
import type { ReflectionPose } from '../sequences/ReflectionSequence';

const window = WINDOWS.find((w) => w.id === 'living')!;
/** Az üveg síkja, egy hajszállal a szoba felé. */
const GLASS_Z = HOUSE.depth - HOUSE.outerWall / 2 + WINDOW_MODEL.inset - R.glassLift;
/** A kamera tükörképének helye. */
const MIRRORED_Z = 2 * GLASS_Z - R.camera.z;

/**
 * Tükörkép a nappali ablakában, a 8.2 jelenethez. A koppanás után sötét alaknak látszik, mintha valaki kint állna. A szobáról a jelenet elején egyetlen kép készül a kamera
 * tükörképéből; Dani külön jelenetben áll az üveg mögött, és képkockánként rajzolódik.
 */
export class WindowReflection {
  readonly glass: Mesh<PlaneGeometry, ShaderMaterial>;
  /** Dani mellszobrának helye, a szoba felé fordulva. */
  readonly bust = new Group();
  /** Az alak teste a mellszobor alatt: távolról lebegne nélküle. */
  private readonly body: Mesh<CylinderGeometry, MeshBasicMaterial>;
  private readonly scene = new Scene();
  private readonly fire = new PointLight(LIGHTS.fire.color, 0, LIGHTS.fire.distance);
  private readonly room = new WebGLRenderTarget(R.room.width, R.room.height, { type: HalfFloatType, samples: 4 });
  private readonly face = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
  private readonly eye = new PerspectiveCamera(R.room.verticalFovDeg, R.room.width / R.room.height, MIRRORED_Z - GLASS_Z + R.room.clear, CAMERA.far);
  private readonly size = new Vector2();
  private readonly clearColor = new Color();

  constructor() {
    this.eye.position.set(R.camera.x, R.camera.y, MIRRORED_Z);
    this.eye.updateMatrixWorld();
    const matrix = new Matrix4().multiplyMatrices(this.eye.projectionMatrix, this.eye.matrixWorldInverse);
    this.glass = new Mesh(new PlaneGeometry(window.width, window.height), new ShaderMaterial({
      uniforms: {
        roomMap: { value: this.room.texture }, faceMap: { value: this.face.texture }, eye: { value: matrix },
        roomStrength: { value: 0 }, faceStrength: { value: 0 }, cover: { value: 0 },
      },
      vertexShader: /* glsl */ `
        uniform mat4 eye;
        varying vec4 vRoom, vScreen;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vRoom = eye * world;
          gl_Position = vScreen = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D roomMap, faceMap;
        uniform float roomStrength, faceStrength, cover;
        varying vec4 vRoom, vScreen;
        void main() {
          vec2 r = vRoom.xy / vRoom.w * 0.5 + 0.5;
          vec2 edge = smoothstep(0.0, 0.04, r) * smoothstep(0.0, 0.04, 1.0 - r);
          vec4 face = texture2D(faceMap, vScreen.xy / vScreen.w * 0.5 + 0.5);
          vec3 room = texture2D(roomMap, r).rgb * edge.x * edge.y * roomStrength;
          // Dani eltakarja a mögötte lévő szobát.
          gl_FragColor = vec4(room * (1.0 - face.a * min(1.0, faceStrength / ${R.faceOpacity.toFixed(3)})) + face.rgb * faceStrength, face.a * cover);
        }`,
      // A fény hozzáadódik, a sötét alak viszont takarja a kinti képet.
      transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, depthWrite: false,
    }));
    this.glass.name = 'window-reflection';
    this.glass.position.set(window.x, window.sill + window.height / 2, GLASS_Z);
    this.glass.rotation.y = Math.PI;
    this.glass.visible = false;

    // Az arcmodell megérkezéséig szürke doboz (SPEC 11).
    const [w, h, d] = MODELS.daniBust.size;
    this.bust.position.set(R.camera.x, R.camera.y, MIRRORED_Z);
    this.bust.rotation.y = Math.PI;
    const placeholder = new Mesh(new BoxGeometry(w, h, d).translate(0, R.bustTop - h / 2, 0), new MeshStandardMaterial({ color: 0x858585, roughness: 0.6 }));
    placeholder.name = 'placeholder';
    const { radius: [bw, bd], top, bottom, color } = R.figure.body;
    this.body = new Mesh(new CylinderGeometry(1, 0.8, top - bottom, 24).scale(bw, 1, bd).translate(0, (top + bottom) / 2, 0), new MeshBasicMaterial({ color }));
    this.body.name = 'body';
    this.bust.add(placeholder, this.body);
    this.placeFire();
    this.scene.add(this.bust, this.fire, new HemisphereLight(R.fill.sky, R.fill.ground, R.fill.intensity));
  }

  /** Dani arcmodellje: az origója a szeménél van, +Z felé néz. */
  attach(model: Object3D): void {
    const old = this.bust.getObjectByName('placeholder') as Mesh<BoxGeometry, MeshStandardMaterial>;
    this.bust.remove(old);
    old.geometry.dispose();
    old.material.dispose();
    this.bust.add(model);
  }

  /** Betöltéskor: az árnyalók és a textúrák előkészítése, hogy az alak ne akadással jelenjen meg. */
  warm(renderer: WebGLRenderer, camera: PerspectiveCamera): void {
    const visible = this.glass.visible;
    this.glass.visible = true;
    const culled: Object3D[] = [];
    this.bust.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
    this.render(renderer, camera);
    for (const o of culled) o.frustumCulled = true;
    this.glass.visible = visible;
  }

  /** Lefényképezi a szobát a kamera tükörképéből. Ami az üveg és a függöny síkjában van, kimarad. */
  capture(renderer: WebGLRenderer, scene: Scene): void {
    const { visible } = this.glass;
    this.glass.visible = false;
    renderer.setRenderTarget(this.room);
    renderer.clear();
    renderer.render(scene, this.eye);
    renderer.setRenderTarget(null);
    this.glass.visible = visible;
  }

  /** A tűz fénye a mellszobron; a szoba felől, a kandalló oldaláról jön. */
  private placeFire(): void {
    const { x, y, z } = this.bust.position;
    this.fire.position.set(x + R.light.x, y + R.light.y, z + R.light.z);
  }

  /** A szoborhoz tartozó kép a szemlélő tükörképe; messziről közelebb hozva, mintha az üveg túloldalán állna. */
  private follow(eye: PerspectiveCamera, reach: number): void {
    const { x, y, z } = eye.position;
    const away = Math.max(0.01, GLASS_Z - z), depth = Math.min(away, R.figure.depth);
    // Az üvegnek ezen a pontján látszik: szemből a saját helyén, oldalról az ablaktáblában marad, nem a függöny mögött.
    const seen = MathUtils.clamp(x, window.x - reach, window.x + reach);
    this.bust.position.set(x + (seen - x) * (1 + depth / away), y, GLASS_Z + depth);
    this.placeFire();
  }

  /** A koppanás után, a jelenet előtt: sötét alak az ablakban. `level` 0..1. */
  showFigure(level: number, eye: PerspectiveCamera): void {
    this.glass.visible = level > 0 && eye.position.z < GLASS_Z;
    if (!this.glass.visible) return;
    this.follow(eye, R.figure.reach);
    this.setLight(0, R.figure.strength * level, R.figure.cover * level, 1);
  }

  private setLight(room: number, face: number, cover: number, flare: number): void {
    const u = this.glass.material.uniforms;
    u['roomStrength']!.value = room;
    u['faceStrength']!.value = face;
    u['cover']!.value = cover;
    this.fire.intensity = R.light.intensity * flare;
  }

  /** `undefined`: nincs jelenet. */
  show(pose: ReflectionPose | undefined, eye?: PerspectiveCamera): void {
    this.glass.visible = pose !== undefined;
    if (!pose) return;
    if (eye) this.follow(eye, window.width / 2);
    const dark = R.figure.strength * pose.figure;
    this.setLight(pose.room * R.roomOpacity * pose.flare, dark + pose.face * R.faceOpacity, R.figure.cover * pose.figure, pose.flare);
  }

  /** Dani tükörképe, képkockánként, a kirajzolás előtt. */
  render(renderer: WebGLRenderer, camera: PerspectiveCamera): void {
    if (!this.glass.visible) return;
    renderer.getDrawingBufferSize(this.size);
    this.face.setSize(this.size.x, this.size.y);
    renderer.getClearColor(this.clearColor);
    const alpha = renderer.getClearAlpha();
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(this.face);
    renderer.clear();
    renderer.render(this.scene, camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(this.clearColor, alpha);
  }
}

import {
  AdditiveBlending, BoxGeometry, Color, Group, HalfFloatType, HemisphereLight, Matrix4, Mesh, MeshStandardMaterial, type Object3D, PerspectiveCamera,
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
 * Tükörkép a nappali ablakában, csak a 8.2 jelenethez. A szobáról a jelenet elején egyetlen kép készül a kamera
 * tükörképéből; Dani külön jelenetben áll az üveg mögött, és képkockánként rajzolódik.
 */
export class WindowReflection {
  readonly glass: Mesh<PlaneGeometry, ShaderMaterial>;
  /** Dani mellszobrának helye, a szoba felé fordulva. */
  readonly bust = new Group();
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
        roomStrength: { value: 0 }, faceStrength: { value: 0 },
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
        uniform float roomStrength, faceStrength;
        varying vec4 vRoom, vScreen;
        void main() {
          vec2 r = vRoom.xy / vRoom.w * 0.5 + 0.5;
          vec2 edge = smoothstep(0.0, 0.04, r) * smoothstep(0.0, 0.04, 1.0 - r);
          vec4 face = texture2D(faceMap, vScreen.xy / vScreen.w * 0.5 + 0.5);
          vec3 room = texture2D(roomMap, r).rgb * edge.x * edge.y * roomStrength;
          // Dani eltakarja a mögötte lévő szobát.
          gl_FragColor = vec4(room * (1.0 - face.a * min(1.0, faceStrength / ${R.faceOpacity.toFixed(3)})) + face.rgb * faceStrength, 1.0);
        }`,
      transparent: true, blending: AdditiveBlending, depthWrite: false,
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
    this.bust.add(placeholder);
    this.fire.position.set(R.camera.x + R.light.x, R.camera.y + R.light.y, MIRRORED_Z + R.light.z);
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

  /** `undefined`: nincs jelenet. */
  show(pose: ReflectionPose | undefined): void {
    this.glass.visible = pose !== undefined;
    if (!pose) return;
    const u = this.glass.material.uniforms;
    u['roomStrength']!.value = pose.room * R.roomOpacity * pose.flare;
    u['faceStrength']!.value = pose.face * R.faceOpacity;
    this.fire.intensity = R.light.intensity * pose.flare;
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

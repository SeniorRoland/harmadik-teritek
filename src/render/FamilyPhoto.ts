import {
  HalfFloatType, LinearMipmapLinearFilter, Mesh, MathUtils, NormalBlending, OrthographicCamera, PerspectiveCamera, PlaneGeometry,
  Scene, ShaderMaterial, UnsignedByteType, WebGLRenderTarget, type Texture, type WebGLRenderer,
} from 'three';
import { CAMERA, FAMILY_PHOTO_ALIGN as F } from '../config';
import { familyPhotoPose, type PhotoAlign } from '../interact/PhotoAlign';
import type { World } from '../world/World';
import { SEPIA_GLSL } from './sepia';

const SIZE = { width: Math.round(F.textureHeight * F.aspect), height: F.textureHeight } as const;
const DISTANCE = 1;
/** A lap ennyiszer nagyobb a képnél: a széle feketére takarja a képernyő maradékát. */
const APRON = 6;

/**
 * A családi kép. A textúrája az 1994-es jelenetből készül, ugyanarról a pontról és ugyanazzal
 * a látószöggel, ahonnan a játékosnak meg kell találnia, ezért illesztve pontosan fedi a teret.
 */
export class FamilyPhoto {
  /** A kamera elé tartott kép. */
  readonly overlay: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly target = new WebGLRenderTarget(SIZE.width, SIZE.height, {
    type: HalfFloatType, samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, anisotropy: 4,
  });

  constructor() {
    const height = 2 * DISTANCE * Math.tan(MathUtils.degToRad(F.verticalFovDeg / 2));
    this.overlay = new Mesh(new PlaneGeometry(height * F.aspect * APRON, height * APRON), new ShaderMaterial({
      uniforms: { map: { value: this.target.texture }, opacity: { value: 0 }, blur: { value: 0 }, tone: { value: 1 }, apron: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = (uv - 0.5) * ${APRON.toFixed(1)} + 0.5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        #include <common>
        uniform sampler2D map;
        uniform float opacity, blur, tone, apron;
        varying vec2 vUv;
        ${SEPIA_GLSL}
        void main() {
          vec2 inside = step(vec2(0.0), vUv) * step(vUv, vec2(1.0));
          if (inside.x * inside.y == 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, apron); return; }
          // Több minta egy élesebb szintről: a puszta mipszint kockás volna.
          float lod = blur * ${F.maxBlur.toFixed(2)};
          vec2 reach = (exp2(lod) - 1.0) / vec2(${SIZE.width.toFixed(1)}, ${SIZE.height.toFixed(1)});
          vec3 color = vec3(0.0);
          for (int i = 0; i < 16; i++) {
            vec2 cell = vec2(float(i % 4), float(i / 4)) / 1.5 - 1.0;
            color += textureLod(map, vUv + cell * reach, max(0.0, lod - 0.5)).rgb;
          }
          gl_FragColor = vec4(sepia(color / 16.0, floor(vUv * 700.0) / 700.0, tone), opacity);
        }`,
      transparent: true, blending: NormalBlending, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    this.overlay.name = 'familyPhoto';
    this.overlay.frustumCulled = this.overlay.visible = false;
  }

  get texture(): Texture { return this.target.texture; }

  /** Lefényképezi a múltat. */
  capture(renderer: WebGLRenderer, scene: Scene, world: World): void {
    const camera = new PerspectiveCamera(F.verticalFovDeg, F.aspect, CAMERA.near, CAMERA.far);
    const { yaw, pitch } = familyPhotoPose();
    camera.position.set(F.camera.x, F.camera.y, F.camera.z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    world.setPast(true);
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    world.setPast(false);
  }

  /** A kamera elé teszi a képet, az illesztés állása szerint. */
  update(align: PhotoAlign, camera: PerspectiveCamera): void {
    this.overlay.visible = align.active;
    if (!align.active) return;
    this.overlay.position.set(0, 0, -DISTANCE).applyQuaternion(camera.quaternion).add(camera.position);
    this.overlay.quaternion.copy(camera.quaternion);
    const u = this.overlay.material.uniforms;
    u['opacity']!.value = align.opacity;
    u['blur']!.value = align.blur;
    // Ahogy a tér felveszi a régi tónust, úgy adja át a kép.
    u['tone']!.value = 1 - align.blend;
    u['apron']!.value = align.cinematic ? MathUtils.clamp((align.opacity - F.heldOpacity) / (1 - F.heldOpacity), 0, 1) : 0;
  }

  /** A kép PNG-ként, a játékéval egyező tónusleképezéssel. */
  async toPng(renderer: WebGLRenderer): Promise<Blob> {
    const { width, height } = SIZE;
    const out = new WebGLRenderTarget(width, height, { type: UnsignedByteType, depthBuffer: false });
    const material = new ShaderMaterial({
      uniforms: { map: { value: this.target.texture }, toneMappingExposure: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        #include <common>
        #include <tonemapping_pars_fragment>
        uniform sampler2D map;
        varying vec2 vUv;
        ${SEPIA_GLSL}
        void main() {
          vec3 c = sepia(textureLod(map, vUv, 0.0).rgb, vUv, 1.0);
          gl_FragColor = sRGBTransferOETF(vec4(AgXToneMapping(c), 1.0));
        }`,
      depthTest: false, depthWrite: false, toneMapped: false,
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    const scene = new Scene();
    scene.add(quad);
    const pixels = new Uint8Array(width * height * 4);
    renderer.setRenderTarget(out);
    renderer.render(scene, new OrthographicCamera());
    renderer.setRenderTarget(null);
    renderer.readRenderTargetPixels(out, 0, 0, width, height, pixels);
    quad.geometry.dispose();
    material.dispose();
    out.dispose();

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const image = new ImageData(width, height);
    const row = width * 4;
    for (let y = 0; y < height; y++) image.data.set(pixels.subarray((height - 1 - y) * row, (height - y) * row), y * row);
    canvas.getContext('2d')!.putImageData(image, 0, 0);
    return new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('A kép nem készült el'))), 'image/png'));
  }
}

import { Mesh, type PerspectiveCamera, PlaneGeometry, ShaderMaterial, type Texture } from 'three';
import { FAMILY_PHOTO_ALIGN as F, MINERS_PHOTO as P } from '../config';
import { MINERS_SETUP, type PhotoAlign } from '../interact/PhotoAlign';

/** A kamera elé tartott bányászkép (SPEC-4 6.3). A háttere a felvételi folyosó, ezért illesztve pontosan fedi a teret. */
export class MinersOverlay {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;

  /** `front`: a kézbe vett fénykép előlapja. */
  constructor(private readonly front: () => Texture | null) {
    // A lap mindig a képernyőt takarja: a kép a közepén van, körülötte sötét.
    this.mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms: { map: { value: null }, opacity: { value: 0 }, blur: { value: 0 }, apron: { value: 0 }, scale: { value: [1, 1] } },
      vertexShader: 'uniform vec2 scale; varying vec2 vUv; void main() { vUv = position.xy * scale * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D map;
        uniform float opacity, blur, apron;
        varying vec2 vUv;
        void main() {
          vec2 inside = step(vec2(0.0), vUv) * step(vUv, vec2(1.0));
          if (inside.x * inside.y == 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, apron); return; }
          float lod = blur * ${F.maxBlur.toFixed(2)};
          vec2 reach = (exp2(lod) - 1.0) / vec2(${P.width.toFixed(1)}, ${P.height.toFixed(1)});
          vec3 color = vec3(0.0);
          for (int i = 0; i < 16; i++) {
            vec2 cell = vec2(float(i % 4), float(i / 4)) / 1.5 - 1.0;
            color += textureLod(map, vUv + cell * reach, max(0.0, lod - 0.5)).rgb;
          }
          gl_FragColor = vec4(color / 16.0 * ${P.overlayLevel.toFixed(2)}, opacity);
        }`,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    this.mesh.name = 'minersOverlay';
    this.mesh.frustumCulled = this.mesh.visible = false;
  }

  update(align: PhotoAlign, camera: PerspectiveCamera): void {
    this.mesh.visible = align.active && align.setup === MINERS_SETUP;
    if (!this.mesh.visible) return;
    const u = this.mesh.material.uniforms, tall = Math.tan((camera.fov * Math.PI) / 360) / Math.tan((MINERS_SETUP.verticalFovDeg * Math.PI) / 360), scale = u['scale']!.value as number[];
    u['map']!.value = this.front();
    scale[1] = tall;
    scale[0] = (tall * camera.aspect) / (P.width / P.height);
    u['opacity']!.value = align.opacity;
    u['blur']!.value = align.blur;
    u['apron']!.value = align.cover;
  }
}

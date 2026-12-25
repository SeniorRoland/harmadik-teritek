import {
  AddEquation, Color, CustomBlending, HalfFloatType, LinearMipmapLinearFilter, Mesh, NoBlending, OneFactor, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial,
  type Texture, Vector3, WebGLRenderTarget, type WebGLRenderer,
} from 'three';

export const BASE_LAYER = 'base';

/** A fénytérkép rétegeit (alap és lámpánként egy) egyetlen képpé összegzi a felkapcsolt lámpák szerint. */
export class LightmapMixer {
  private readonly target: WebGLRenderTarget;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly layers: { id: string; mesh: Mesh }[] = [];

  /** `fill`: egyenletes derengés, hogy a sötét helyiségben is lehessen tájékozódni. */
  constructor(maps: ReadonlyMap<string, Texture>, fill: readonly [number, number, number] = [0, 0, 0]) {
    const base = maps.get(BASE_LAYER)!, { width, height } = base.image as { width: number; height: number };
    this.target = new WebGLRenderTarget(width, height, { type: HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
    this.target.texture.channel = 1;
    const quad = new PlaneGeometry(2, 2);
    for (const [id, map] of maps) {
      const mesh = new Mesh(quad, new ShaderMaterial({
        uniforms: { map: { value: map }, fill: { value: id === BASE_LAYER ? new Vector3(...fill) : new Vector3() } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D map; uniform vec3 fill; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(map, vUv).rgb + fill, 1.0); }',
        depthTest: false, depthWrite: false,
        ...(id === BASE_LAYER ? { blending: NoBlending } : { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor }),
      }));
      mesh.frustumCulled = false;
      mesh.renderOrder = id === BASE_LAYER ? 0 : 1;
      this.layers.push({ id, mesh });
      this.scene.add(mesh);
    }
  }

  get texture(): Texture { return this.target.texture; }

  mix(renderer: WebGLRenderer, lit: ReadonlySet<string>): void {
    for (const { id, mesh } of this.layers) mesh.visible = id === BASE_LAYER || lit.has(id);
    const before = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), color = renderer.getClearColor(new Color());
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(before);
    renderer.setClearColor(color, alpha);
  }
}

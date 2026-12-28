import { DoubleSide, MeshStandardMaterial, NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture, Vector2 } from 'three';
import { SURFACES } from '../config';
import { litByStreet, snowOnTop } from './streetLight';

export type SurfaceId = keyof typeof SURFACES;
export const SURFACE_IDS = Object.keys(SURFACES) as SurfaceId[];
const PLAIN: Readonly<Record<SurfaceId, number>> = { floor: 0x4a3524, plaster: 0xb5a98f, tile: 0x6b4a3a, walltile: 0xcfc6b0, snow: 0xc4ccd8, wood: 0x6d6e60, brick: 0x7a4030, rug: 0x5a2f28, bark: 0x4a4038, timber: 0x54483a, planks: 0x463c32, linen: 0xa39c8c, iron: 0x4b4340, card: 0x9a8c74, leather: 0x6a5240, rock: 0x4c4843, mud: 0x3a2f26 };

function withGlow(material: MeshStandardMaterial): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute vec3 glow;\nvarying vec3 vGlow;\nvoid main() {\nvGlow = glow;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying vec3 vGlow;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;');
  };
  material.customProgramCacheKey = () => 'glow';
  return material;
}

/**
 * A ház és az udvar felületei. Textúra nélkül is használhatók, így a világ megjelenítő nélkül is felépül;
 * a képeket az `apply` teszi rá.
 */
export class Surfaces {
  readonly materials = Object.fromEntries(SURFACE_IDS.map((id) => [id, new MeshStandardMaterial({
    color: PLAIN[id], roughness: 0.9, name: id,
  })])) as Record<SurfaceId, MeshStandardMaterial>;
  /** Fenyőágak: átlátszó képű lapok, mindkét oldalról. */
  readonly needles = litByStreet(new MeshStandardMaterial({ color: 0x22361f, roughness: 0.95, side: DoubleSide, name: 'needles' }), 'street-needles', snowOnTop(0.74, 1.12));
  /** A karácsonyfa ágai: hó nélkül, az égők derengésével (`glow` csúcsadat). */
  readonly indoorNeedles = withGlow(new MeshStandardMaterial({ color: 0x22361f, roughness: 0.85, side: DoubleSide, name: 'indoorNeedles' }));
  readonly outside: MeshStandardMaterial[] = [this.needles];
  private readonly variants: { id: SurfaceId; material: MeshStandardMaterial }[] = [];

  /** Ugyanaz a felület külön beállításokkal, például saját fénytérképpel. */
  variant(id: SurfaceId, color = 0xffffff): MeshStandardMaterial {
    const material = this.materials[id].clone();
    material.userData['tint'] = color;
    this.variants.push({ id, material });
    return material;
  }

  apply(id: SurfaceId, maps: { color: Texture; normal: Texture; rough: Texture }): void {
    for (const [kind, map] of Object.entries(maps)) {
      map.wrapS = map.wrapT = RepeatWrapping;
      map.repeat.setScalar(1 / SURFACES[id]);
      map.anisotropy = 8;
      map.colorSpace = kind === 'color' ? SRGBColorSpace : NoColorSpace;
    }
    for (const m of [this.materials[id], ...this.variants.filter((v) => v.id === id).map((v) => v.material)]) {
      m.color.set((m.userData['tint'] as number | undefined) ?? 0xffffff);
      m.map = maps.color;
      m.normalMap = maps.normal;
      m.normalScale = new Vector2(0.8, 0.8);
      m.roughnessMap = maps.rough;
      m.roughness = 1;
      m.needsUpdate = true;
    }
  }

  setNeedles(map: Texture): void {
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    for (const m of [this.needles, this.indoorNeedles]) {
      m.setValues({ map, alphaTest: 0.35, color: m === this.needles ? 0xffffff : 0xb4c4a4 });
      m.needsUpdate = true;
    }
  }

  /** Saját, textúra nélküli anyag a kinti fényekkel. */
  paint(material: MeshStandardMaterial, surface?: string, declarations?: string): MeshStandardMaterial {
    this.outside.push(litByStreet(material, `street-paint-${material.name}`, surface, declarations));
    return material;
  }

  /** Kinti felület: az éjszakai ég tükröződését és az utcai lámpák fényét kapja. */
  outdoor(id: SurfaceId, color = 0xffffff): MeshStandardMaterial {
    const material = litByStreet(this.variant(id, color));
    this.outside.push(material);
    return material;
  }
}

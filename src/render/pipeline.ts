import * as THREE from 'three';
import {
  BloomEffect, EffectComposer, EffectPass, KawaseBlurPass, KernelSize, NoiseEffect, RenderPass,
  SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { BrightnessEffect } from './brightness';
import { PastEffect } from './sepia';
import { GRAIN, VIGNETTE } from '../config';
import { QUALITY, type QualityLevel } from './quality';

export interface Pipeline {
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer;
  /** Előre lefordítja a jelenet árnyalóit, és egyszer mindent kirajzol, hogy játék közben semmi ne akadjon. A képernyőt a hívónak kell takarnia. */
  warm(): Promise<void>;
  setSize(width: number, height: number): void;
  setQuality(level: QualityLevel): void;
  setBrightness(value: number): void;
  /** Elmossa a hátteret, és fölé rajzolja a vizsgált tárgy jelenetét. */
  setInspecting(on: boolean): void;
  /** A kézben tartott családi kép rajzolása, elmosás nélkül. */
  setAligning(on: boolean): void;
  /** Fulladás: a kép széle besötétedik, 0..1. */
  setChoke(amount: number): void;
  /** A múlt szemcsés, meleg tónusa, 0..1. */
  setPast(amount: number): void;
}

export function createPipeline(
  canvas: HTMLCanvasElement, scene: THREE.Scene, inspectScene: THREE.Scene, camera: THREE.PerspectiveCamera, level: QualityLevel,
): Pipeline {
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: false, stencil: false, depth: false, powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // A lámpák állnak: az árnyék csak akkor készül újra, ha mozdul valami (Game).
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NoToneMapping; // a tónusleképezést az effekt végzi

  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  const main = new RenderPass(scene, camera);
  composer.addPass(main);
  const ao = new N8AOPostPass(scene, camera, innerWidth, innerHeight);
  ao.configuration.aoRadius = 0.6;
  ao.configuration.intensity = 2.5;
  composer.addPass(ao);
  const blur = new KawaseBlurPass({ kernelSize: KernelSize.LARGE });
  const inspect = new RenderPass(inspectScene, camera);
  inspect.clearPass.setClearFlags(false, true, false); // az elmosott kép megmarad, csak a mélység törlődik
  // Utána semmi sem olvas mélységet, így a másolása fölösleges.
  inspect.needsDepthBlit = false;
  blur.enabled = inspect.enabled = false;
  composer.addPass(blur);
  composer.addPass(inspect);
  const past = new PastEffect(), brightness = new BrightnessEffect();
  const vignette = new VignetteEffect({ darkness: VIGNETTE.darkness, offset: VIGNETTE.offset });
  const grain = new NoiseEffect({ premultiply: true });
  grain.blendMode.opacity.value = GRAIN;
  composer.addPass(new EffectPass(
    camera,
    past,
    new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1, intensity: 0.5 }),
    new SMAAEffect(),
    new ToneMappingEffect({ mode: ToneMappingMode.AGX }),
    brightness,
    vignette,
    grain,
  ));

  const pipeline: Pipeline = {
    renderer, composer,
    async warm() {
      // Az árnyaló a rajzolás céljától is függ: a képernyőre fordított változatot a kompozitor nem tudná használni.
      const target = renderer.getRenderTarget();
      renderer.setRenderTarget(composer.inputBuffer);
      const ready = [scene, inspectScene].map((s) => renderer.compileAsync(s, camera));
      renderer.setRenderTarget(target);
      await Promise.all(ready);
      // A textúrák és a hálók a kirajzoláskor kerülnek a videókártyára, a látómezőn kívüliek is.
      const culled: THREE.Object3D[] = [];
      scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
      renderer.shadowMap.needsUpdate = true;
      composer.render(0);
      for (const o of culled) o.frustumCulled = true;
      renderer.shadowMap.needsUpdate = true;
    },
    setSize(width, height) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      composer.setSize(width, height);
    },
    setInspecting(on) { blur.enabled = inspect.enabled = on; },
    setAligning(on) { inspect.enabled = on; },
    setBrightness(value) { brightness.brightness = value; },
    setChoke(amount) {
      vignette.darkness = THREE.MathUtils.lerp(VIGNETTE.darkness, VIGNETTE.choke.darkness, amount);
      vignette.offset = THREE.MathUtils.lerp(VIGNETTE.offset, VIGNETTE.choke.offset, amount);
    },
    setPast(amount) { past.amount = amount; },
    setQuality(next) {
      const q = QUALITY[next];
      renderer.setPixelRatio(Math.min(devicePixelRatio, q.maxPixelRatio));
      // A mélységet csak az AO olvassa.
      ao.enabled = main.needsDepthBlit = q.ao !== 'off';
      ao.configuration.halfRes = q.ao === 'half';
      pipeline.setSize(innerWidth, innerHeight);
    },
  };
  pipeline.setQuality(level);
  return pipeline;
}

import * as THREE from 'three';
import {
  BloomEffect, EffectComposer, EffectPass, KawaseBlurPass, KernelSize, NoiseEffect, RenderPass,
  SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { PastEffect } from './sepia';
import { QUALITY, type QualityLevel } from './quality';

export interface Pipeline {
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer;
  setSize(width: number, height: number): void;
  setQuality(level: QualityLevel): void;
  /** Elmossa a hátteret, és fölé rajzolja a vizsgált tárgy jelenetét. */
  setInspecting(on: boolean): void;
  /** A kézben tartott családi kép rajzolása, elmosás nélkül. */
  setAligning(on: boolean): void;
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
  renderer.toneMapping = THREE.NoToneMapping; // a tónusleképezést az effekt végzi

  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  composer.addPass(new RenderPass(scene, camera));
  const ao = new N8AOPostPass(scene, camera, innerWidth, innerHeight);
  ao.configuration.aoRadius = 0.6;
  ao.configuration.intensity = 2.5;
  composer.addPass(ao);
  const blur = new KawaseBlurPass({ kernelSize: KernelSize.LARGE });
  const inspect = new RenderPass(inspectScene, camera);
  inspect.clearPass.setClearFlags(false, true, false); // az elmosott kép megmarad, csak a mélység törlődik
  blur.enabled = inspect.enabled = false;
  composer.addPass(blur);
  composer.addPass(inspect);
  const past = new PastEffect();
  composer.addPass(new EffectPass(
    camera,
    past,
    new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1, intensity: 0.5 }),
    new SMAAEffect(),
    new ToneMappingEffect({ mode: ToneMappingMode.AGX }),
    new VignetteEffect({ darkness: 0.45, offset: 0.3 }),
    new NoiseEffect({ premultiply: true }),
  ));

  const pipeline: Pipeline = {
    renderer, composer,
    setSize(width, height) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      composer.setSize(width, height);
    },
    setInspecting(on) { blur.enabled = inspect.enabled = on; },
    setAligning(on) { inspect.enabled = on; },
    setPast(amount) { past.amount = amount; },
    setQuality(next) {
      const q = QUALITY[next];
      renderer.setPixelRatio(Math.min(devicePixelRatio, q.maxPixelRatio));
      ao.enabled = q.ao !== 'off';
      ao.configuration.halfRes = q.ao === 'half';
      pipeline.setSize(innerWidth, innerHeight);
    },
  };
  pipeline.setQuality(level);
  return pipeline;
}

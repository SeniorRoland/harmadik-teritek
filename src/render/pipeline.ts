import * as THREE from 'three';
import {
  BloomEffect, EffectComposer, EffectPass, NoiseEffect, RenderPass,
  SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { QUALITY, type QualityLevel } from './quality';

export interface Pipeline {
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer;
  setSize(width: number, height: number): void;
  setQuality(level: QualityLevel): void;
}

export function createPipeline(
  canvas: HTMLCanvasElement, scene: THREE.Scene, camera: THREE.PerspectiveCamera, level: QualityLevel,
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
  composer.addPass(new EffectPass(
    camera,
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

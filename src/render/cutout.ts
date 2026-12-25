import { type Camera, Color, DataUtils, HalfFloatType, type Scene, WebGLRenderTarget, type WebGLRenderer } from 'three';

/** A jelenet egy rajzvászonra, átlátszó alapon. */
export function renderCutout(renderer: WebGLRenderer, scene: Scene, camera: Camera, width: number, height: number): HTMLCanvasElement {
  const target = new WebGLRenderTarget(width, height, { type: HalfFloatType, samples: 4 });
  const color = renderer.getClearColor(new Color()), alpha = renderer.getClearAlpha();
  renderer.setClearColor(0, 0);
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, camera);
  const pixels = new Uint16Array(width * height * 4);
  renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
  renderer.setRenderTarget(null);
  renderer.setClearColor(color, alpha);
  target.dispose();

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const image = new ImageData(width, height), value = (i: number) => DataUtils.fromHalfFloat(pixels[i]!);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const from = ((height - 1 - y) * width + x) * 4, to = (y * width + x) * 4, a = Math.min(1, value(from + 3));
    if (a === 0) continue;
    for (let k = 0; k < 3; k++) image.data[to + k] = 255 * Math.min(1, Math.max(0, value(from + k) / a)) ** (1 / 2.2);
    image.data[to + 3] = 255 * a;
  }
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return canvas;
}

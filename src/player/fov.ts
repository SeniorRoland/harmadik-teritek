/** A Three.js kamera függőleges látószöget vár; a beállítás vízszintes. Fokban. */
/** Ugyanaz a látószög, ennyiszeres nagyítással. */
export const zoomedFov = (verticalDeg: number, times: number): number => (Math.atan(Math.tan((verticalDeg * Math.PI) / 360) / times) * 360) / Math.PI;

export function verticalFov(horizontalDeg: number, aspect: number): number {
  const half = (horizontalDeg * Math.PI) / 360;
  return (Math.atan(Math.tan(half) / aspect) * 360) / Math.PI;
}

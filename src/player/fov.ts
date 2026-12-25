/** A Three.js kamera függőleges látószöget vár; a beállítás vízszintes. Fokban. */
export function verticalFov(horizontalDeg: number, aspect: number): number {
  const half = (horizontalDeg * Math.PI) / 360;
  return (Math.atan(Math.tan(half) / aspect) * 360) / Math.PI;
}

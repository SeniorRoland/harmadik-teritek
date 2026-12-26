/** A műszerfal és a telefon kijelzőinek rajza. */

/** Két óra: sebesség (0–180) és fordulat (0–7). */
export function drawGauges(c: CanvasRenderingContext2D, speed: number, rev: number): void {
  const { width: w, height: h } = c.canvas;
  c.fillStyle = '#070707';
  c.fillRect(0, 0, w, h);
  const dial = (x: number, max: number, every: number, value: number, scale: number) => {
    const y = h * 0.54, r = h * 0.4, at = (v: number) => Math.PI * (0.8 + 1.4 * (v / max));
    c.strokeStyle = '#ffb067'; c.fillStyle = '#ffb067'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `${h * 0.085}px Arial, sans-serif`;
    for (let v = 0; v <= max; v += every / 2) {
      const a = at(v), big = v % every === 0;
      c.lineWidth = big ? 4 : 2;
      c.beginPath(); c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x + Math.cos(a) * r * (big ? 0.87 : 0.92), y + Math.sin(a) * r * (big ? 0.87 : 0.92)); c.stroke();
      if (big) c.fillText(String(v / scale), x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
    }
    const a = at(Math.min(max, value));
    c.strokeStyle = '#ff4a1c'; c.lineWidth = 6;
    c.beginPath(); c.moveTo(x - Math.cos(a) * r * 0.15, y - Math.sin(a) * r * 0.15); c.lineTo(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86); c.stroke();
    c.fillStyle = '#1a1a1a'; c.beginPath(); c.arc(x, y, r * 0.13, 0, 7); c.fill();
  };
  dial(w * 0.28, 180, 20, speed, 1);
  dial(w * 0.73, 7, 1, rev * 7, 1);
  // Reflektor visszajelző.
  c.fillStyle = '#4fd06a';
  c.beginPath(); c.arc(w * 0.505, h * 0.2, 7, 0, 7); c.fill();
}

/** Térerő: négy oszlop; `bars` világít, 0 esetén áthúzva. */
function signal(c: CanvasRenderingContext2D, x: number, y: number, s: number, bars: number): void {
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i < bars ? '#ffffff' : '#5a5f68';
    const h = s * (0.35 + 0.22 * i);
    c.fillRect(x + i * s * 0.28, y - h, s * 0.19, h);
  }
  if (bars > 0) return;
  c.strokeStyle = '#ff5a4d'; c.lineWidth = s * 0.11; c.lineCap = 'round';
  const k = s * 0.24, cx = x + s * 1.35, cy = y - s * 0.5;
  c.beginPath(); c.moveTo(cx - k, cy - k); c.lineTo(cx + k, cy + k); c.moveTo(cx + k, cy - k); c.lineTo(cx - k, cy + k); c.stroke();
}
function battery(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.strokeStyle = '#d5d8dd'; c.lineWidth = s * 0.08; c.strokeRect(x, y - s * 0.8, s * 1.3, s * 0.65);
  c.fillStyle = '#d5d8dd'; c.fillRect(x + s * 0.12, y - s * 0.68, s * 0.55, s * 0.41); c.fillRect(x + s * 1.35, y - s * 0.6, s * 0.1, s * 0.25);
}

/** A tartóban álló telefon: óra és „Nincs térerő”. */
export function drawDashPhone(c: CanvasRenderingContext2D, clock: string, noSignal: string): void {
  const { width: w, height: h } = c.canvas, sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#18243a'); sky.addColorStop(1, '#070a12');
  c.fillStyle = sky; c.fillRect(0, 0, w, h);
  signal(c, w * 0.08, h * 0.065, w * 0.1, 0);
  battery(c, w * 0.76, h * 0.068, w * 0.1);
  c.fillStyle = '#f3f5f8'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `300 ${w * 0.32}px 'Segoe UI', Arial, sans-serif`; c.fillText(clock, w / 2, h * 0.3);
  c.fillStyle = '#ff8a7d'; c.font = `600 ${w * 0.115}px 'Segoe UI', Arial, sans-serif`; c.fillText(noSignal, w / 2, h * 0.47, w * 0.9);
}

/** A kézben tartott telefon az SMS-sel. A szöveget szavanként tördeli. */
export function drawSms(c: CanvasRenderingContext2D, clock: string, text: string, bars: number): void {
  const { width: w, height: h } = c.canvas, size = w * 0.072, pad = w * 0.07;
  c.fillStyle = '#0d1118'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#e8ebf0'; c.textBaseline = 'middle'; c.textAlign = 'left';
  c.font = `600 ${w * 0.058}px 'Segoe UI', Arial, sans-serif`; c.fillText(clock, pad, h * 0.04);
  signal(c, w * 0.62, h * 0.052, w * 0.065, bars);
  battery(c, w * 0.83, h * 0.054, w * 0.065);
  c.fillStyle = '#171d28'; c.fillRect(0, h * 0.075, w, h * 0.1);
  // Névjegykép arc nélkül: a feladó a szövegből derül ki.
  c.fillStyle = '#7d6a52'; c.beginPath(); c.arc(w / 2, h * 0.125, w * 0.075, 0, 7); c.fill();
  c.fillStyle = '#d9cdb9'; c.beginPath(); c.arc(w / 2, h * 0.118, w * 0.028, 0, 7); c.fill();
  c.beginPath(); c.ellipse(w / 2, h * 0.151, w * 0.046, w * 0.03, 0, Math.PI, 0); c.fill();
  c.font = `${size}px 'Segoe UI', Arial, sans-serif`;
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (c.measureText(next).width > w - 4.2 * pad && line) { lines.push(line); line = word; } else line = next;
  }
  lines.push(line);
  const top = h * 0.22, row = size * 1.38, tall = lines.length * row + pad * 1.3;
  c.fillStyle = '#28313f'; c.beginPath(); c.roundRect(pad * 0.8, top, w - pad * 2.2, tall, w * 0.055); c.fill();
  c.fillStyle = '#f4f6f9';
  lines.forEach((l, i) => c.fillText(l, pad * 1.6, top + pad * 0.65 + row * (i + 0.5)));
}

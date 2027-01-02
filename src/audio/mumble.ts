import { MUMBLE as M } from '../config';

/** Egy szereplő hangja. */
export interface Speaker {
  /** Alaphang (Hz), és mennyivel mélyül a mondat végére. */
  pitch: number; fall: number;
  /** A hangképző üreg mérete a férfi alaphanghoz képest: a kisebb szám mélyebb, sötétebb hang. */
  tract: number;
  /** Eddig a frekvenciáig (Hz) hallatszik: ettől tompa, és ettől nem érthető. */
  cutoff: number;
  breath: number; pace: number;
  /** A szokásoshoz képest ilyen hangos. */
  volume?: number;
  /** Csak ez a sáv szól (Hz), mint egy telefonkagylóban. */
  band?: readonly [number, number];
}

export interface Syllable { vowel: string; onset: number; start: number; length: number; stress: number; rise: boolean }

/** A magánhangzók két rezonanciája (Hz). */
const FORMANTS: Readonly<Record<string, readonly [number, number]>> = {
  a: [600, 1050], á: [760, 1350], e: [580, 1700], é: [400, 2050], i: [300, 2150], í: [280, 2250], o: [450, 850], ó: [400, 780],
  ö: [430, 1450], ő: [400, 1400], u: [320, 750], ú: [290, 700], ü: [300, 1650], ű: [280, 1600],
};
/** Mennyi hang marad a szótag eleji mássalhangzó alatt: a zárhangnál szinte semmi, az orrhangnál sok. */
const openness = (c: string): number => (/[ptkbdgc]/.test(c) ? 0.06 : /[szfvh]/.test(c) ? 0.22 : /[mnlrj]/.test(c) ? 0.5 : 0.75);

/** Zárójeles felirat, például „[Három koppanás]”: hang leírása, nem beszéd. */
export const isSpoken = (text: string): boolean => text !== '' && !text.startsWith('[');

/** A szöveg szótagjai időben. Az írásjeleknél szünet van, a szavak első szótagja hangsúlyos. */
export function syllables(text: string, pace = 1): Syllable[] {
  const out: Syllable[] = [];
  let at: number = M.lead, before = ' ', wordStart = true;
  for (const c of text.toLowerCase()) {
    const digit = c >= '0' && c <= '9';
    if (c in FORMANTS || digit) {
      const vowel = digit ? 'e' : c, length = (/[áéíóőúű]/.test(c) ? M.long : M.short) * pace;
      out.push({ vowel, onset: digit ? openness('t') : openness(before), start: at, length, stress: wordStart ? 1 : M.unstressed, rise: false });
      at += length;
      wordStart = false;
    } else if (c === ' ') { at += M.wordGap * pace; wordStart = true; }
    else if (out.length > 0) {
      if (c === ',') at += M.comma * pace;
      // Szám után a pont sorszám vagy dátum, nem mondatvég.
      if (/[.…?!]/.test(c) && !/\d/.test(before)) at += M.stop * pace;
      if (c === '?') out.at(-1)!.rise = true;
    }
    before = c;
  }
  return out;
}

/** Mennyire van nyitva a száj a mondat adott pillanatában, 0..1. */
export function mouthAt(list: readonly Syllable[], time: number): number {
  let s: Syllable | undefined;
  for (const x of list) if (x.start <= time) s = x;
  if (!s || time > s.start + s.length) return 0;
  const into = (time - s.start) / s.length, wide = Math.min(1, FORMANTS[s.vowel]![0] / 700);
  return wide * (0.6 + 0.4 * s.stress) * Math.sin(Math.PI * Math.min(1, into)) ** 0.7;
}

/** Azonos szöveghez mindig ugyanaz a hang tartozik. */
function randomOf(text: string): () => number {
  let s = 2166136261;
  for (let i = 0; i < text.length; i++) s = Math.imul(s ^ text.charCodeAt(i), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let v = Math.imul(s ^ (s >>> 15), 1 | s);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

/** Kétpólusú rezonátor, változtatható frekvenciával. */
class Resonator {
  private a = 0; private b = 0; private k = 0;
  private readonly r: number;
  constructor(width: number) { this.r = Math.exp((-Math.PI * width) / M.rate); }
  tune(frequency: number): void { this.k = 2 * this.r * Math.cos((2 * Math.PI * frequency) / M.rate); }
  step(x: number): number {
    const { k, r } = this, y = (1 - k + r * r) * x + k * this.a - r * r * this.b;
    this.b = this.a; this.a = y;
    return y;
  }
}

/** Szavak nélküli, tompa mormogás a szöveg ritmusában. Mono minták, `MUMBLE.rate` másodpercenként. */
export function mumble(text: string, speaker: Speaker): Float32Array<ArrayBuffer> {
  const list = syllables(text, speaker.pace), last = list.at(-1);
  if (!last) return new Float32Array(0);
  const end = last.start + last.length, out = new Float32Array(Math.ceil((end + M.tail) * M.rate)), random = randomOf(text);
  const first = new Resonator(90), second = new Resonator(140), lids = Array.from({ length: M.poles }, () => 0);
  const glide = 1 - Math.exp(-1 / (M.glide * M.rate)), soft = 1 - Math.exp(-1 / (M.attack * M.rate)), lid = 1 - Math.exp((-2 * Math.PI * speaker.cutoff) / M.rate);
  const offsets = list.map(() => 1 + (random() - 0.5) * 2 * M.waver);
  let i = 0, phase = 0, level = 0, pitch = speaker.pitch, drift = 0, [f1, f2] = FORMANTS[list[0]!.vowel]!, power = 0;
  for (let n = 0; n < out.length; n++) {
    const time = n / M.rate;
    while (i < list.length - 1 && time >= list[i + 1]!.start) i++;
    const s = list[i]!, into = (time - s.start) / s.length, [g1, g2] = FORMANTS[s.vowel]!;
    const voiced = into >= 0 && into < 1 ? (into < M.onset ? s.onset : 1 - 0.35 * into) * s.stress : 0;
    level += (voiced - level) * soft;
    f1 += (g1 * speaker.tract - f1) * glide;
    f2 += (g2 * speaker.tract - f2) * glide;
    drift += (random() - 0.5) * M.jitter - drift * 0.002;
    const tune = speaker.pitch * (1 - speaker.fall * (time / end)) * offsets[i]! * (0.94 + 0.06 * s.stress) * (s.rise ? 1 + M.question * Math.min(1, Math.max(0, into)) : 1);
    pitch += (tune - pitch) * glide;
    phase = (phase + (pitch * (1 + drift)) / M.rate) % 1;
    // A hangszalag rezgése: lassú nyílás, gyors zárás.
    const cord = phase < 0.6 ? Math.sin((Math.PI * phase) / 0.6) ** 2 * phase * 1.6 : 0;
    const x = (cord - 0.25 + (random() - 0.5) * speaker.breath) * level;
    // A rezonancia lassan csúszik, elég ritkán újraszámolni.
    if (n % M.retune === 0) { first.tune(f1); second.tune(f2); }
    let y = first.step(x) + M.second * second.step(x);
    for (let k = 0; k < M.poles; k++) y = lids[k] = lids[k]! + (y - lids[k]!) * lid;
    out[n] = y;
    power += y * y;
  }
  // Egyenletes hangerő: a rövid és a hosszú mondat is ugyanolyan hangos.
  const gain = M.loudness / Math.sqrt(power / (end * M.rate) + 1e-12);
  let mean = 0;
  for (let n = 0; n < out.length; n++) {
    mean += (out[n]! - mean) * M.rumbleCut;
    out[n] = Math.tanh((out[n]! - mean) * gain) * Math.min(1, (out.length - n) / (M.tail * M.rate));
  }
  return out;
}

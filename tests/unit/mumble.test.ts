import { describe, expect, it } from 'vitest';
import { MUMBLE as M, SPEAKERS, SUBTITLE } from '../../src/config';
import { isSpoken, mumble, syllables } from '../../src/audio/mumble';
import { TEXTS } from '../../src/story/chapter1/texts.hu';
import { partsOf } from '../../src/ui/SubtitleQueue';

const dani = SPEAKERS.dani;
/** Ennél hosszabb feliratot nem lehet egy pillantással átfogni. */
const LONGEST = 125;
const rms = (x: Float32Array, from = 0, to = x.length) => { let s = 0; for (let i = from; i < to; i++) s += x[i]! ** 2; return Math.sqrt(s / (to - from)); };
/** Hangmagasság (Hz) az adott időpont körül, a jel önmagával vett hasonlóságából. */
const pitchAt = (x: Float32Array, time: number) => {
  const n = 1200, from = Math.round(time * M.rate) - n / 2;
  let best = 0, lag = 0;
  for (let l = Math.floor(M.rate / 220); l < M.rate / 70; l++) {
    let s = 0;
    for (let i = from; i < from + n; i++) s += (x[i] ?? 0) * (x[i + l] ?? 0);
    if (s > best) { best = s; lag = l; }
  }
  return M.rate / lag;
};
/** Az energia aránya a megadott frekvencia fölött. */
const above = (x: Float32Array, limit: number) => {
  const n = 2048, power = [0, 0];
  for (let k = 1; k < n / 2; k += 3) {
    let re = 0, im = 0;
    for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), a = (2 * Math.PI * k * i) / n, v = (x[i + 4000] ?? 0) * w; re += v * Math.cos(a); im += v * Math.sin(a); }
    power[(k * M.rate) / n > limit ? 1 : 0]! += re * re + im * im;
  }
  return power[1]! / (power[0]! + power[1]!);
};
const spoken = Object.entries(TEXTS).filter(([id, t]) => /\.say$|^hint\.|^knock\.|^window\.|^reflection\.|^prologue\.(?!sms|noSignal)/.test(id) && isSpoken(t));

describe('hangimitáció', () => {
  it('minden magánhangzó egy szótag, az írásjelnél szünet van', () => {
    const s = syllables('Papa széke.');
    expect(s.map((x) => x.vowel).join('')).toBe('aaée');
    const gap = (text: string) => { const [a, b] = syllables(text) as [ReturnType<typeof syllables>[0], ReturnType<typeof syllables>[0]]; return b.start - a.start - a.length; };
    expect(gap('Ő. A')).toBeGreaterThan(gap('Ő, a'));
    expect(gap('Ő, a')).toBeGreaterThan(gap('Ő a'));
  });
  it('a hang leírásához nem szól', () => {
    expect(isSpoken(TEXTS['knock.caption']!)).toBe(false);
    expect(isSpoken('')).toBe(false);
    expect(mumble('…', dani)).toHaveLength(0);
  });
  it('minden mondat belefér a felirata idejébe, és egy felirat sem túl hosszú', () => {
    expect(spoken.length).toBeGreaterThan(20);
    for (const [id, all] of spoken) for (const t of partsOf(all)) expect(t.length, id).toBeLessThanOrEqual(LONGEST);
    for (const [id, all] of spoken) for (const t of partsOf(all)) expect(mumble(t, dani).length / M.rate, id).toBeLessThan(SUBTITLE.baseTime + t.length * SUBTITLE.perCharacter);
  });
  it('egyformán hangos, nem torz, és nem kattan a szélén', () => {
    for (const [id, t] of spoken) {
      const x = mumble(t, dani);
      expect(rms(x), id).toBeGreaterThan(M.loudness * 0.6);
      expect(rms(x), id).toBeLessThan(M.loudness * 1.1);
      expect(x.every((v) => Math.abs(v) < 0.95), id).toBe(true);
      expect(Math.abs(x[0]!) + Math.abs(x.at(-1)!), id).toBeLessThan(0.01);
    }
  });
  it('tompa: 1500 Hz fölött szinte semmi', () => expect(above(mumble(TEXTS['clue.coat.say']!, dani), 1500)).toBeLessThan(0.02));
  it('a kérdés vége felfelé hajlik, a kijelentésé lefelé', () => {
    const end = (t: string) => { const s = syllables(t).at(-1)!; return pitchAt(mumble(t, dani), s.start + s.length * 0.75); };
    expect(end('Papa?')).toBeGreaterThan(dani.pitch * 1.05);
    expect(end('Papa.')).toBeLessThan(dani.pitch);
  });
  it('ugyanaz a mondat mindig ugyanúgy szól', () => expect(mumble('Papa széke.', dani)).toEqual(mumble('Papa széke.', dani)));
});

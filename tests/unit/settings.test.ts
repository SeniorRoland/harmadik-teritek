import { describe, expect, it } from 'vitest';
import assets from '../../ASSETS.md?raw';
import { FIRE, LIGHTS, SETTINGS } from '../../src/config';
import { MODELS } from '../../src/core/assetManifest';
import { DEFAULT_SETTINGS, displayExponent, parseSettings } from '../../src/core/Settings';
import { TEXTS } from '../../src/story/chapter1/texts.hu';
import { parseCredits } from '../../src/ui/credits';
import { Fire, flicker } from '../../src/world/Fire';

describe('beállítások', () => {
  it('mentés nélkül és sérült mentésnél az alapértékek érvényesek', () => {
    for (const raw of [null, '', '{', '[]', '"x"', 'null']) expect(parseSettings(raw)).toEqual(DEFAULT_SETTINGS);
  });
  it('a mentett érték visszajön, a hibás mező az alapértékre esik, a túl nagy a határra', () => {
    const s = parseSettings(JSON.stringify({ ...DEFAULT_SETTINGS, fov: 500, sensitivity: 'gyors', sfx: 0.4, invertY: true, subtitles: 'huge', headBob: 1 }));
    expect(s).toEqual({ ...DEFAULT_SETTINGS, fov: SETTINGS.fov.max, sfx: 0.4, invertY: true });
  });
  it('az alapérték minden csúszkán a határok között van', () => {
    for (const key of ['fov', 'sensitivity', 'brightness', 'ambient', 'voice', 'sfx'] as const) {
      expect(DEFAULT_SETTINGS[key]).toBeGreaterThanOrEqual(SETTINGS[key].min);
      expect(DEFAULT_SETTINGS[key]).toBeLessThanOrEqual(SETTINGS[key].max);
    }
  });
  it('a nagyobb fényerő világosít, az alapérték nem változtat', () => {
    expect(displayExponent(1)).toBe(1);
    expect(0.1 ** displayExponent(1.4)).toBeGreaterThan(0.1);
    expect(0.1 ** displayExponent(0.8)).toBeLessThan(0.1);
  });
});

describe('villódzás', () => {
  it('a tűz fényében nincs 3 Hz-nél gyorsabb összetevő', () => {
    const rate = 60, n = rate * 40;
    const v = Array.from({ length: n }, (_, i) => (flicker(i / rate) - 1) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)));
    const strength = (hz: number) => {
      let re = 0, im = 0;
      v.forEach((x, i) => { const a = (2 * Math.PI * hz * i) / rate; re += x * Math.cos(a); im += x * Math.sin(a); });
      return (4 * Math.hypot(re, im)) / n;
    };
    for (let hz = 3; hz < 15; hz += 0.025) expect(strength(hz), `${hz.toFixed(2)} Hz`).toBeLessThan(FIRE.flicker * 0.02);
  });
  it('csökkentett módban a fény állandó', () => {
    const fire = new Fire();
    fire.steady = true;
    for (let i = 0; i < 100; i++) { fire.update(0.037, false); expect(fire.light.intensity).toBe(LIGHTS.fire.intensity); }
  });
});

describe('készítők', () => {
  const credits = parseCredits(assets);
  it('minden modell szerepel, szerzővel és licenccel', () => {
    // Amelyik még nincs meg, az a „Még hiányzó modellek” táblázatban van, négy oszloppal.
    const missing = assets.split('\n').filter((l) => /^\| `[\w-]+\.glb` \|/.test(l) && l.split('|').length === 6);
    expect(credits.models.length + missing.length).toBe(Object.keys(MODELS).length);
    for (const m of credits.models) {
      expect(m.name).not.toBe('');
      expect(m.license).not.toBe('');
      expect(m.author || m.license).not.toMatch(/hiányzik|[`|\\]/);
      if (m.license !== 'Saját') { expect(m.author).not.toBe(''); expect(m.url).toMatch(/^https:/); }
      expect(m.changes).not.toMatch(/[`|]/);
    }
  });
  it('a Microsoft licencszövege elérhető', () => {
    const faces = credits.models.filter((m) => m.author === 'Microsoft');
    expect(faces.map((m) => [m.license, m.licenseFile])).toEqual(Array(7).fill(['MIT', 'licenses/microsoft-rocketbox.txt']));
    expect(Object.keys(import.meta.glob('../../public/licenses/*.txt', { query: '?url' }))).toContain('../../public/licenses/microsoft-rocketbox.txt');
  });
  it('a hangok és a felületek is szerepelnek', () => {
    expect(credits.sounds.join()).toContain('saját szerzemény');
    expect(credits.textures.join()).toContain('Saját készítés');
  });
});

it('a menü minden felirata megvan', () => {
  for (const key of ['quality', 'fov', 'sensitivity', 'brightness', 'ambient', 'voice', 'sfx', 'subtitles', 'headBob', 'reduceFlicker', 'invertY']) {
    expect(TEXTS[`settings.${key}`], key).toBeTruthy();
  }
});

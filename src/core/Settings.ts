import { SETTINGS } from '../config';

export type SubtitleSize = keyof typeof SETTINGS.subtitleScale;
export type SliderKey = 'fov' | 'sensitivity' | 'brightness' | 'ambient' | 'voice' | 'sfx';
export type SwitchKey = 'headBob' | 'reduceFlicker' | 'invertY';

/** A minőség külön kulcson van (`render/quality.ts`), mert azt az első indításkor mérés választja. */
export type Settings = Record<SliderKey, number> & Record<SwitchKey, boolean> & {
  subtitles: SubtitleSize;
  /** Az első indítás fényerő-beállítása megtörtént. */
  calibrated: boolean;
};

const KEY = 'harmadik-teritek:settings';
export const SLIDERS: readonly SliderKey[] = ['fov', 'sensitivity', 'brightness', 'ambient', 'voice', 'sfx'];
export const SWITCHES: readonly SwitchKey[] = ['headBob', 'reduceFlicker', 'invertY'];
export const DEFAULT_SETTINGS: Readonly<Settings> = {
  fov: SETTINGS.fov.initial, sensitivity: SETTINGS.sensitivity.initial, brightness: SETTINGS.brightness.initial,
  ambient: SETTINGS.ambient.initial, voice: SETTINGS.voice.initial, sfx: SETTINGS.sfx.initial,
  subtitles: 'medium', headBob: true, reduceFlicker: false, invertY: false, calibrated: false,
};

/** Mezőnként ellenőriz: ami hibás, az alapértékre esik. */
export function parseSettings(raw: string | null): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS };
  let saved: Record<string, unknown>;
  try { saved = Object(JSON.parse(raw ?? '{}')) as Record<string, unknown>; } catch { return out; }
  for (const key of SLIDERS) {
    const v = saved[key], { min, max } = SETTINGS[key];
    if (typeof v === 'number' && Number.isFinite(v)) out[key] = Math.min(max, Math.max(min, v));
  }
  for (const key of [...SWITCHES, 'calibrated'] as const) {
    const v = saved[key];
    if (typeof v === 'boolean') out[key] = v;
  }
  const size = saved['subtitles'];
  if (typeof size === 'string' && Object.hasOwn(SETTINGS.subtitleScale, size)) out.subtitles = size as SubtitleSize;
  return out;
}

export function loadSettings(): Settings {
  try { return parseSettings(localStorage.getItem(KEY)); } catch { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(settings: Settings): void {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* tárhely nélkül csak erre a futásra szól */ }
}

/** A fényerő a kész kép színeinek kitevője: a fekete és a fehér a helyén marad. */
export const displayExponent = (brightness: number): number => 1 / brightness;

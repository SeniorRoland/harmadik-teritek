import { BEAT_IDS, CLUE_IDS, type StoryState } from '../story/types';

export const SAVE_KEY = 'harmadik-teritek:save:v1';

export interface SaveV1 {
  version: 1;
  chapter: 1;
  story: StoryState;
  player: { x: number; y: number; z: number; yaw: number; pitch: number };
  openDoors: string[];
  /** Az égő lámpák helyiségei. A régi mentésekben nincs. */
  lamps?: string[];
  savedAt: string;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Sérült vagy ismeretlen mentésnél null: ilyenkor új játék indul. */
export function parseSave(raw: string | null): SaveV1 | null {
  if (!raw) return null;
  try {
    const d: unknown = JSON.parse(raw);
    if (!isObj(d) || d['version'] !== 1 || d['chapter'] !== 1 || typeof d['savedAt'] !== 'string') return null;
    const s = d['story'], p = d['player'], doors = d['openDoors'];
    if (!isObj(s) || !isObj(p) || !Array.isArray(doors) || !doors.every((x) => typeof x === 'string')) return null;
    const lamps = d['lamps'];
    if (lamps !== undefined && !(Array.isArray(lamps) && lamps.every((x) => typeof x === 'string'))) return null;
    if (!(BEAT_IDS as readonly unknown[]).includes(s['beat'])) return null;
    const clues = s['clues'];
    if (!Array.isArray(clues) || !clues.every((c) => (CLUE_IDS as readonly unknown[]).includes(c))) return null;
    if (!isObj(s['flags']) || !Object.values(s['flags']).every((f) => typeof f === 'boolean')) return null;
    if (!['playSeconds', 'beatSeconds', 'idleSeconds', 'armedSeconds', 'cooldown'].every((k) => isNum(s[k]))) return null;
    if (!['x', 'y', 'z', 'yaw', 'pitch'].every((k) => isNum(p[k]))) return null;
    return d as unknown as SaveV1;
  } catch {
    return null;
  }
}

export function loadSave(): SaveV1 | null {
  try { return parseSave(localStorage.getItem(SAVE_KEY)); } catch { return null; }
}

export function writeSave(save: SaveV1): boolean {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); return true; } catch { return false; }
}

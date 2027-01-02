import { questionOf } from '../story/chapter2/dialogues';
import { BEAT2_IDS, CLUE2_IDS, type Story2State } from '../story/chapter2/types';
import { BEAT3_IDS, CLUE3_IDS, type Story3State } from '../story/chapter3/types';
import { BEAT4_IDS, CLUE4_IDS, type Story4State } from '../story/chapter4/types';
import { ANNA_ANSWERS, BEAT5_IDS, CLUE5_IDS, RESCUED, type Story5State } from '../story/chapter5/types';
import { BEAT_IDS, CLUE_IDS, type StoryState } from '../story/types';

export const SAVE_KEY = 'harmadik-teritek:save:v1';
/** A legtávolabbi fejezet, ameddig a játékos eljutott: onnan a főmenüből is indulhat. */
export const REACHED_KEY = 'harmadik-teritek:reached';

interface SavedWorld {
  player: { x: number; y: number; z: number; yaw: number; pitch: number };
  openDoors: string[];
  /** Az égő lámpák helyiségei. A régi mentésekben nincs. */
  lamps?: string[];
  savedAt: string;
}
export interface SaveV1 extends SavedWorld { version: 1; chapter: 1; story: StoryState }
/** A 2. fejezettől: a történet a fejezet számát és a feltett kérdéseket is őrzi. */
export interface SaveV2 extends SavedWorld { version: 2; chapter: 2; story: Story2State }
export interface SaveV3 extends SavedWorld { version: 3; chapter: 3; story: Story3State }
export interface SaveV4 extends SavedWorld { version: 4; chapter: 4; story: Story4State }
export interface SaveV5 extends SavedWorld { version: 5; chapter: 5; story: Story5State }
export type Save = SaveV1 | SaveV2 | SaveV3 | SaveV4 | SaveV5;

/** Mentésverziónként a fejezet lépései és nyomai. */
const KNOWN = {
  1: { beats: BEAT_IDS, clues: CLUE_IDS },
  2: { beats: BEAT2_IDS, clues: [...CLUE_IDS, ...CLUE2_IDS] },
  3: { beats: BEAT3_IDS, clues: [...CLUE_IDS, ...CLUE2_IDS, ...CLUE3_IDS] },
  4: { beats: BEAT4_IDS, clues: [...CLUE_IDS, ...CLUE2_IDS, ...CLUE3_IDS, ...CLUE4_IDS] },
  5: { beats: BEAT5_IDS, clues: [...CLUE_IDS, ...CLUE2_IDS, ...CLUE3_IDS, ...CLUE4_IDS, ...CLUE5_IDS] },
} as const satisfies Record<number, { beats: readonly string[]; clues: readonly string[] }>;

type Version = keyof typeof KNOWN;
const isVersion = (v: unknown): v is Version => typeof v === 'number' && Object.hasOwn(KNOWN, v);
/** Hiányzó vagy ismert választás. */
const isChoice = (v: unknown, known: readonly unknown[]): boolean => v === undefined || known.includes(v);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Sérült vagy ismeretlen mentésnél null: ilyenkor új játék indul. */
export function parseSave(raw: string | null): Save | null {
  if (!raw) return null;
  try {
    const d: unknown = JSON.parse(raw);
    if (!isObj(d) || !isVersion(d['version']) || d['chapter'] !== d['version'] || typeof d['savedAt'] !== 'string') return null;
    const known: { beats: readonly unknown[]; clues: readonly unknown[] } = KNOWN[d['version']];
    const s = d['story'], p = d['player'], doors = d['openDoors'];
    if (!isObj(s) || !isObj(p) || !Array.isArray(doors) || !doors.every((x) => typeof x === 'string')) return null;
    const lamps = d['lamps'];
    if (lamps !== undefined && !(Array.isArray(lamps) && lamps.every((x) => typeof x === 'string'))) return null;
    if (!known.beats.includes(s['beat'])) return null;
    const clues = s['clues'];
    if (!Array.isArray(clues) || !clues.every((c) => known.clues.includes(c))) return null;
    if (!isObj(s['flags']) || !Object.values(s['flags']).every((f) => typeof f === 'boolean')) return null;
    if (!['playSeconds', 'beatSeconds', 'idleSeconds', 'armedSeconds', 'cooldown'].every((k) => isNum(s[k]))) return null;
    if (!['x', 'y', 'z', 'yaw', 'pitch'].every((k) => isNum(p[k]))) return null;
    if (d['version'] !== 1) {
      const asked = s['asked'];
      if (s['chapter'] !== d['version'] || !Array.isArray(asked) || !asked.every((q) => typeof q === 'string' && questionOf(q) !== undefined)) return null;
    }
    // A rejtvények állása az M21-gyel jött: ami hiányzik belőle, azt a fejezet a betöltéskor pótolja.
    if (d['version'] === 4 && !(s['puzzles'] === undefined || isObj(s['puzzles'])) ) return null;
    if (d['version'] === 5 && !(Array.isArray(s['heard']) && isChoice(s['anna'], ANNA_ANSWERS) && isChoice(s['rescued'], RESCUED))) return null;
    // A pince elkészülte előtt a fejezet a nyitott pinceajtónál ért véget: az ilyen mentés onnan folytatódik.
    if (d['version'] === 3 && s['beat'] === 'end' && !clues.includes('glasses')) { s['beat'] = 'open'; s['beatSeconds'] = 0; }
    // A zárójelenet elkészülte előtt a 4. fejezet a kompresszorházba lépve ért véget.
    if (d['version'] === 4 && s['beat'] === 'end' && !clues.includes('signals')) { s['beat'] = 'signal'; s['beatSeconds'] = s['armedSeconds'] = 0; }
    return d as unknown as Save;
  } catch {
    return null;
  }
}

export function loadSave(): Save | null {
  try { return parseSave(localStorage.getItem(SAVE_KEY)); } catch { return null; }
}

export function writeSave(save: Save): boolean {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); return true; } catch { return false; }
}

export function reachedChapter(): number {
  try { return Number(localStorage.getItem(REACHED_KEY)) || 1; } catch { return 1; }
}
export function markReached(chapter: number): void {
  try { if (chapter > reachedChapter()) localStorage.setItem(REACHED_KEY, String(chapter)); } catch { /* nincs tárhely: a menüben nem jelenik meg */ }
}

export const CLUE_IDS = [
  'footprints', 'table', 'thirdPlate', 'chair', 'photo',
  'coat', 'backDoor', 'cellarHook', 'familyPhoto', 'yardSnow',
] as const;
export type ClueId = (typeof CLUE_IDS)[number];

export const BEAT_IDS = [
  'intro', 'approach', 'explore', 'rumble', 'knock', 'aftermath', 'reflection', 'end',
] as const;
export type BeatId = (typeof BEAT_IDS)[number];

export interface StoryState {
  beat: BeatId;
  /** A megtalálás sorrendjében. */
  clues: ClueId[];
  flags: Record<string, boolean>;
  playSeconds: number;
  /** Az aktuális lépésben eltelt idő. */
  beatSeconds: number;
  /** Az utolsó új nyom óta eltelt idő. */
  idleSeconds: number;
  /** A döndülés feltételeinek teljesülése, az utójátékban az ablakban látott alak óta eltelt idő. */
  armedSeconds: number;
  /** Vizsgálódás utáni türelmi idő, visszafelé számol. */
  cooldown: number;
}

export type StoryEvent =
  | { type: 'clue:found'; id: ClueId }
  | { type: 'zone:enter'; zone: string }
  | { type: 'zone:leave'; zone: string }
  | { type: 'sequence:done'; id: string }
  /** Tárgyvizsgálat vagy fotóillesztés nyílt meg, illetve zárult be. */
  | { type: 'ui:blocking'; on: boolean }
  /** Szünetben és nyitott napló mellett ne küldd. */
  | { type: 'tick'; dt: number };

export type StoryCommand =
  | { type: 'say'; textId: string }
  | { type: 'playSequence'; id: string }
  | { type: 'setRadio'; on: boolean }
  | { type: 'hintSound'; clue: ClueId }
  | { type: 'hintNotebook'; clue: ClueId }
  /** Megreccsen a jég a nappali ablakán. */
  | { type: 'windowCall' }
  | { type: 'save' };

export interface StoryResult { state: StoryState; commands: StoryCommand[] }
export type StoryReducer = (state: StoryState, event: StoryEvent) => StoryResult;

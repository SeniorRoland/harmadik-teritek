import type { ClueId } from '../types';

/** Ezek nélkül a fejezet nem mehet tovább. A sorrend egyben a súgó sorrendje. */
export const REQUIRED_CLUES: readonly ClueId[] = ['table', 'photo', 'backDoor', 'familyPhoto'];

export interface OpenQuestion { id: string; when: (clues: readonly ClueId[], knocked: boolean) => boolean }

export const OPEN_QUESTIONS: readonly OpenQuestion[] = [
  { id: 'question.whereIsPapa', when: (c) => c.includes('backDoor') || c.includes('yardSnow') },
  { id: 'question.thirdPlate', when: (c) => c.includes('thirdPlate') || c.includes('familyPhoto') },
  { id: 'question.whoIsHe', when: (c) => c.includes('photo') },
  { id: 'question.whoKnocked', when: (_c, knocked) => knocked },
];

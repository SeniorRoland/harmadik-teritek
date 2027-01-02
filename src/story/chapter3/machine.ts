import { CHAPTER3 as C, STORY } from '../../config';
import { REQUIRED_CLUES } from '../chapter1/clues';
import { REQUIRED2 } from '../chapter2/clues';
import type { Story2State } from '../chapter2/types';
import { passed, withFlag, withoutPresence, zoneChanged } from '../common';
import { hintOf3, routeKnown, searched } from './clues';
import { type Beat3Id, type EveryClueId, isHunted, type Story3Command, type Story3Event, type Story3Result, type Story3State } from './types';

const NICHE = ['carbideTin', 'crumbs', 'dents'] as const;
const keep = (state: Story3State): Story3Result => ({ state, commands: [] });

/** A 2. fejezet végéről minden megtalált nyommal, a menüből kezdve a kötelezőkkel, jelzők nélkül. */
export function initialChapter3(from?: Story2State): Story3State {
  return {
    chapter: 3, beat: 'papers', clues: [...(from?.clues ?? [...REQUIRED_CLUES, ...REQUIRED2])], flags: {}, asked: [...(from?.asked ?? [])],
    playSeconds: from?.playSeconds ?? 0, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0, cooldown: 0,
  };
}

/** Lehúzható-e a létra: előbb idelent kell körülnézni. Aki régi mentésből jön, és már lehúzta, azt nem állítja meg. */
export const mayClimb = (s: Story3State): boolean => s.beat !== 'papers' || s.flags['ladder'] === true || searched(s);

/** Kezdéskor és betöltés után egyszer kell végrehajtani. */
export function resumeChapter3(saved: Story3State): Story3Result {
  const state: Story3State = { ...withoutPresence(saved), asked: [...saved.asked] };
  // Aki a látogatás közben lépett ki, annál a kulcs hangjától kezdődik újra.
  if (isHunted(state)) { state.beat = 'intruder'; state.beatSeconds = 0; state.flags['thrownOut'] = state.flags['lockedSaid'] = false; }
  const commands: Story3Command[] = [{ type: 'setRadio', on: false }];
  // A zárójelenet az elejéről indul.
  if (state.beat === 'glasses') { state.beatSeconds = 0; commands.push({ type: 'say', textId: 'glasses.see' }); }
  if (state.beat === 'papers' && state.beatSeconds === 0) commands.push({ type: 'save' });
  return { state, commands };
}

export function reduceChapter3(state: Story3State, event: Story3Event): Story3Result {
  const result = reduce(state, event);
  // A körbejárás közben nincs mentés: a legutóbbi az `intruder` eleje marad.
  return result.state.beat === 'hunt' ? { ...result, commands: result.commands.filter((c) => c.type !== 'save') } : result;
}

function reduce(state: Story3State, event: Story3Event): Story3Result {
  switch (event.type) {
    case 'clue:found': return foundClue(state, event.id);
    case 'zone:enter': return keep(zoneChanged(state, event.zone, true));
    case 'zone:leave': return keep(zoneChanged(state, event.zone, false));
    case 'ui:blocking': return keep({ ...withFlag(state, 'uiBlocking', event.on), cooldown: event.on ? state.cooldown : STORY.cooldownAfterUi });
    case 'ladder:tried': return mayClimb(state) ? keep(state) : { state, commands: [{ type: 'say', textId: 'papers.notYet' }] };
    case 'ladder:pulled': return once(state, 'ladder');
    case 'attic:entered':
      // A telefon lámpája fent kapcsol be először, onnantól mindenhol használható.
      return state.beat === 'papers' ? go(withFlag(state, 'phone', true), 'attic', { type: 'say', textId: 'attic.first' }) : keep(state);
    case 'box:seen': return state.beat === 'attic' ? once(state, 'boxSeen', 'box.locked') : keep(state);
    case 'box:opened': return state.beat === 'attic' ? go(state, 'diary', { type: 'say', textId: 'box.open' }) : keep(state);
    case 'album:seen': return isHunted(state) ? keep(state) : once(state, 'albumSeen', 'album.see');
    case 'diary:remark': return state.beat === 'diary' ? once(state, event.id, `diary.${event.id}`) : keep(state);
    case 'place': return keep(withFlag(withFlag(state, 'upstairs', event.up), 'nearCellar', event.nearCellar));
    case 'intruder:hall': return state.beat === 'intruder' ? go(state, 'hunt') : keep(state);
    case 'intruder:evicted': return isHunted(state) ? once(state, 'thrownOut', 'hunt.thrownOut') : keep(state);
    case 'intruder:gone': return isHunted(state) ? go(withFlag(state, 'visited', true), 'open', { type: 'say', textId: 'hunt.gone' }) : keep(state);
    case 'front:unlocked': return isHunted(state) ? once(state, 'lockedSaid', 'intruder.locked') : keep(state);
    case 'cellar:seen': {
      if (state.beat !== 'open' || state.flags['cellarSeen']) return keep(state);
      const { state: next, commands } = once(state, 'cellarSeen', 'open.door');
      return { state: next, commands: [...commands, { type: 'say', textId: 'open.warning' }] };
    }
    case 'cellar:entered': return state.beat === 'open' ? go(state, 'cellar') : keep(state);
    case 'cellar:wall': return state.beat === 'cellar' ? once(state, 'wallSeen', 'cellar.wall') : keep(state);
    case 'tunnel:entered': return state.beat === 'open' || state.beat === 'cellar' ? go(state, 'tunnel') : keep(state);
    case 'pipe:listened': return listened(state);
    // Aki már talált itt valamit, annak nem kell bemutatni a helyet.
    case 'niche:seen': return state.beat === 'tunnel' ? once(state, 'nicheSeen', NICHE.some((c) => state.clues.includes(c)) ? undefined : 'niche.see') : keep(state);
    // A tábla nélkül Dani nem tudná, merre tovább: előbb azt veszi észre.
    case 'glasses:seen':
      if (state.beat !== 'tunnel') return keep(state);
      return state.clues.includes('sign') ? go({ ...state, clues: [...state.clues, 'glasses'] }, 'glasses', { type: 'say', textId: 'glasses.see' }) : foundClue(state, 'sign');
    case 'sequence:done': return keep(state);
    case 'tick': return tick(state, event.dt, event.talking);
  }
}

/** Ami egyszer történik meg: jelzőt kap, és ment. */
function once(state: Story3State, flag: string, textId?: string): Story3Result {
  if (state.flags[flag]) return keep(state);
  return { state: { ...withFlag(state, flag, true), idleSeconds: 0 }, commands: [...(textId ? [{ type: 'say', textId } as const] : []), { type: 'save' }] };
}

/** A csövet többször is meghallgathatja, de csak az újat mondja ki. A karácsonyokat csak a krétavonásokból tudhatja. */
function listened(state: Story3State): Story3Result {
  const first = once(state, 'listened', 'pipe.listen');
  if (!state.clues.includes('stool')) return first;
  const { state: next, commands } = once(first.state, 'listenedYears', 'pipe.listen.years');
  return { state: next, commands: [...first.commands, ...commands] };
}

function foundClue(state: Story3State, id: EveryClueId): Story3Result {
  if (isHunted(state) || state.beat === 'glasses' || state.beat === 'end') return keep(state);
  const known = state.clues.includes('diary');
  if (state.clues.includes(id)) return id === 'calendar' && known ? once(state, 'calendarRead', 'calendar.after') : keep(state);
  const found: Story3State = { ...state, clues: [...state.clues, id], idleSeconds: 0, armedSeconds: 0 }, lines = [`clue.${id}.say`];
  if (id === 'calendar' && known) { lines[0] = 'calendar.after'; found.flags = { ...found.flags, calendarRead: true }; }
  if (id === 'twoPrints') lines.push('twoPrints.measure');
  // Marci bácsira csak az gyanakszik, aki nála is észrevette ugyanezt.
  if (id === 'carbideTin' && state.clues.includes('carbide')) lines.push('carbideTin.marci');
  if (id === 'crumbs' && state.clues.includes('bejgli')) lines.push('crumbs.marci');
  if (!mayClimb(state) && searched(found)) lines.push('papers.attic');
  if (!routeKnown(state) && routeKnown(found)) lines.push('route.conclude');
  return { state: found, commands: [...lines.map((textId) => ({ type: 'say', textId }) as const), { type: 'save' }] };
}

function tick(prev: Story3State, dt: number, talking?: boolean): Story3Result {
  const state = passed(prev, dt, talking), commands: Story3Command[] = [];
  if (state.beat === 'intruder') {
    const reached = (at: number) => prev.beatSeconds < at && state.beatSeconds >= at;
    if (reached(C.visit.key)) commands.push({ type: 'say', textId: 'intruder.key' });
    if (reached(C.visit.below)) {
      if (state.flags['upstairs']) commands.push({ type: 'say', textId: 'intruder.below' });
      else if (!state.flags['lockedSaid']) { state.flags = { ...state.flags, lockedSaid: true }; commands.push({ type: 'say', textId: 'intruder.locked' }); }
    }
    return { state, commands };
  }
  if (state.beat === 'glasses') {
    if (prev.beatSeconds < C.glasses.call && state.beatSeconds >= C.glasses.call) commands.push({ type: 'say', textId: 'glasses.call' });
    return state.beatSeconds >= C.glasses.end ? go(state, 'end', ...commands) : { state, commands };
  }
  if (state.beat === 'hunt' || state.beat === 'end') return { state, commands };
  if (state.beat === 'papers' && prev.beatSeconds < C.startLine && state.beatSeconds >= C.startLine) commands.push({ type: 'say', textId: 'papers.start' }, { type: 'say', textId: 'papers.think' }, { type: 'say', textId: 'papers.search' });
  if (state.flags['uiBlocking']) return { state, commands };

  const before = state.idleSeconds, hint = hintOf3(state);
  state.idleSeconds += dt;
  if (hint && before < C.hintSay && state.idleSeconds >= C.hintSay) commands.push({ type: 'say', textId: hint });
  if (state.beat === 'diary' && state.clues.includes('confession')) {
    state.armedSeconds += dt;
    if (state.armedSeconds >= C.intruderAfter && state.cooldown === 0 && !state.flags['nearCellar']) return go(state, 'intruder', ...commands);
  }
  return { state, commands };
}

function go(state: Story3State, beat: Beat3Id, ...commands: Story3Command[]): Story3Result {
  return { state: { ...state, beat, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0 }, commands: [...commands, { type: 'save' }] };
}

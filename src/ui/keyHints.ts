/** Egy sor a gombsúgóban: a gomb felirata, a művelet szövege vagy azonosítója; `due`: most erre van szükség, ezért kiemelve látszik. */
export interface KeyHint { key: string; word: string; due?: boolean }

/** Mit csinál most a játékos: ettől függ, melyik gomb mire jó. */
export type KeyMode =
  | 'walk' | 'align' | 'tags' | 'ledger' | 'reading' | 'inspect' | 'book' | 'notebook' | 'diary' | 'lock' | 'listen' | 'hide'
  | 'seat' | 'stuck' | 'stroll' | 'sms' | 'speech' | 'choose' | 'answer' | 'recorder' | 'recording' | 'sliding' | 'lowering' | 'wait';

export interface KeyContext {
  mode: KeyMode;
  /** Amit az E most tenne: szöveg. Üres, ha a célkeresztben nincs semmi. */
  act: string;
  /** Megvan-e a fénykép. */
  photo: boolean;
  /** A telefon lámpája; `undefined`, ha most nem kapcsolható. */
  phone: 'on' | 'off' | undefined;
  /** A telefon gombjára most szükség van. */
  phoneDue: boolean;
  /** Állva a füstben van: le kell guggolnia. */
  crouchDue: boolean;
  zoom: boolean;
  /** Hány kérdés közül választhat; a napló hány oldalpáros. */
  count: number;
}

const MOVES: readonly KeyMode[] = ['walk', 'align', 'stroll'];
const back = { key: 'E', word: 'menu.back' }, turn = { key: 'A D', word: 'keys.turn' };

/** Az adott helyzetben használható gombok. A változó elemek elöl állnak, hogy a jobbra zárt sorban a többi a helyén maradjon. */
export function keyHints(c: KeyContext): KeyHint[] {
  const list: KeyHint[] = [], { mode } = c;
  if (c.act) list.push({ key: 'E', word: c.act });
  switch (mode) {
    case 'align': case 'listen': case 'lowering': list.push(back); break;
    // Az üzem könyvei: az egyikben sort jelöl, a másik mellé odateheti a fényképet.
    case 'ledger': list.push({ key: 'keys.mouse', word: 'keys.pointer' }, { key: 'E', word: 'action.mark' }, { key: 'Tab', word: 'menu.back' }); break;
    case 'reading': list.push(back, { key: 'keys.mouse', word: 'keys.pointer' }); if (c.photo) list.push({ key: 'F', word: 'keys.photo' }); break;
    case 'inspect': list.push(back, { key: 'keys.left', word: 'keys.rotate' }, { key: 'keys.wheel', word: 'keys.closer' }); break;
    case 'book': list.push({ key: 'E', word: 'action.open' }, { key: 'Tab', word: 'menu.back' }, { key: 'keys.left', word: 'keys.rotate' }, { key: 'keys.wheel', word: 'keys.closer' }); break;
    case 'notebook': if (c.count > 1) list.push(turn); list.push({ key: 'Tab', word: 'menu.back' }); break;
    case 'diary': list.push({ key: 'keys.mouse', word: 'keys.pointer' }, { key: 'E', word: 'keys.choose' }, turn, { key: 'Tab', word: 'menu.back' }); break;
    case 'lock': list.push({ key: 'A D', word: 'keys.dial' }, { key: 'W S', word: 'keys.rotate' }, back); break;
    case 'sms': case 'speech': list.push({ key: 'E', word: 'menu.next' }); break;
    case 'choose': list.push(...(c.count > 1 ? [{ key: `1–${c.count}`, word: 'keys.pick' }, { key: 'keys.wheel', word: 'keys.step' }] : []), { key: 'E', word: 'keys.choose' }, { key: 'W A S D', word: 'keys.walkAway' }); break;
    // Saját kérdés: nincs hová elsétálni előle.
    case 'answer': list.push(...(c.count > 1 ? [{ key: `1–${c.count}`, word: 'keys.pick' }, { key: 'keys.wheel', word: 'keys.step' }] : []), { key: 'E', word: 'keys.choose' }); break;
    case 'recorder': case 'recording': list.push({ key: 'A D', word: 'keys.wind' }, { key: 'E', word: mode === 'recorder' ? 'keys.play' : 'action.record' }, { key: 'Tab', word: 'menu.back' }); break;
    case 'sliding': list.push({ key: 'A D', word: 'keys.ruler' }, back); break;
    case 'stuck': list.push({ key: 'W S', word: 'keys.move' }); break;
  }
  if (MOVES.includes(mode)) list.push({ key: 'W A S D', word: 'keys.move' }, { key: 'Shift', word: 'keys.fast' }, { key: 'C', word: 'keys.crouch', due: c.crouchDue });
  if (c.zoom) list.push({ key: 'keys.right', word: 'keys.zoom' });
  if (mode === 'walk') {
    list.push({ key: 'Tab', word: 'keys.notebook' });
    if (c.photo) list.push({ key: 'F', word: 'keys.photo' });
  }
  if (c.phone) list.push({ key: 'Q', word: c.phone === 'on' ? 'action.lampOff' : 'action.lampOn', due: c.phoneDue });
  list.push({ key: 'Esc', word: 'keys.pause' });
  return list;
}

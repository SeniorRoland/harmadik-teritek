import { describe, expect, it } from 'vitest';
import { TEXTS as TEXTS1 } from '../../src/story/chapter1/texts.hu';
import { TEXTS4 } from '../../src/story/chapter4/texts.hu';
import { type KeyContext, keyHints, type KeyMode } from '../../src/ui/keyHints';

const TEXTS: Readonly<Record<string, string>> = { ...TEXTS4, ...TEXTS1 };
const MODES: readonly KeyMode[] = ['walk', 'align', 'tags', 'ledger', 'reading', 'inspect', 'book', 'notebook', 'diary', 'lock', 'listen', 'hide', 'seat', 'stuck', 'stroll', 'sms', 'speech', 'choose', 'answer', 'recorder', 'recording', 'sliding', 'lowering', 'wait'];
const context = (mode: KeyMode, more: Partial<KeyContext> = {}): KeyContext => ({ mode, act: '', photo: false, phone: undefined, phoneDue: false, crouchDue: false, zoom: false, count: 3, ...more });
const shown = (c: KeyContext) => keyHints(c).map((h) => `${TEXTS[h.key] ?? h.key} ${TEXTS[h.word] ?? h.word}`);

describe('gombsúgó', () => {
  it('soha nem üres, a szünet gombja mindig rajta van, és minden felirata megvan', () => {
    for (const mode of MODES) {
      const list = keyHints(context(mode, { phone: 'on', zoom: true, photo: true }));
      expect(list.at(-1)).toMatchObject({ key: 'Esc' });
      for (const { key, word } of list) { expect(TEXTS[word], word).toBeTruthy(); if (key.startsWith('keys.')) expect(TEXTS[key], key).toBeTruthy(); }
    }
  });
  it('járás közben minden gomb látszik, az E mellett az, amit tenne', () => {
    expect(shown(context('walk', { act: 'Kinyit', photo: true, phone: 'on', zoom: true }))).toEqual([
      'E Kinyit', 'W A S D Mozgás', 'Shift Gyors séta', 'C Guggolás', 'Jobb gomb Nagyítás', 'Tab Napló', 'F Fénykép', 'Q Lekapcsol', 'Esc Szünet']);
  });
  it('ami még nincs meg vagy nem használható, az nem szerepel', () => {
    const keys = keyHints(context('walk')).map((h) => h.key);
    for (const key of ['E', 'F', 'Q']) expect(keys).not.toContain(key);
    expect(shown(context('stroll'))).not.toContain('Tab Napló');
    expect(shown(context('wait'))).toEqual(['Esc Szünet']);
  });
  it('a választás a kérdések számát mutatja; egy oldalas naplóban nincs mit lapozni', () => {
    expect(shown(context('choose', { count: 4 }))[0]).toBe('1–4 Választás');
    expect(shown(context('choose', { count: 1 }))).toEqual(['E Kiválaszt', 'W A S D Otthagyja', 'Esc Szünet']);
    expect(shown(context('notebook', { count: 1 }))).toEqual(['Tab Vissza', 'Esc Szünet']);
  });
  it('a magnónál a tekerés és a lejátszás, a végén a felvétel; saját kérdésnél nincs elsétálás', () => {
    expect(shown(context('recorder'))).toEqual(['A D Tekerés', 'E Lejátszás', 'Tab Vissza', 'Esc Szünet']);
    expect(shown(context('recording'))).toEqual(['A D Tekerés', `E ${TEXTS4['action.record']}`, 'Tab Vissza', 'Esc Szünet']);
    expect(shown(context('answer'))).toEqual(['1–3 Választás', 'Görgő Léptetés', 'E Kiválaszt', 'Esc Szünet']);
  });
  it('a telefon gombja kiemelten látszik, amikor szükség van rá', () => {
    expect(keyHints(context('walk', { phone: 'off', phoneDue: true })).filter((h) => h.due)).toEqual([{ key: 'Q', word: 'action.lampOn', due: true }]);
  });
});

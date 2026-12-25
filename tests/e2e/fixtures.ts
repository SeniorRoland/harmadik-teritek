import { test as base } from '@playwright/test';

export { expect, type Page } from '@playwright/test';

/**
 * Szimulált egérzár. A valódi requestPointerLock fej nélkül is a Windows egérmutatóját
 * kezelné, és tesztfutás közben zavarná a felhasználót (lásd CLAUDE.md).
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      let locked: Element | null = null;
      const set = (next: Element | null) => {
        if (next === locked) return;
        locked = next;
        document.dispatchEvent(new Event('pointerlockchange'));
      };
      Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => locked });
      // A böngészőhöz hasonlóan a váltás aszinkron.
      Element.prototype.requestPointerLock = async function (this: Element) { await Promise.resolve(); set(this); };
      Document.prototype.exitPointerLock = () => { queueMicrotask(() => set(null)); };
    });
    await use(page);
  },
});

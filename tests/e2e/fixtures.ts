import { type BrowserContext, chromium, expect as baseExpect, test as base } from '@playwright/test';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

export { type Page } from '@playwright/test';

/** Ennyit vár két próbálkozás között (ms). A Playwright magától egy másodpercet is várna, és a tesztek ideje főleg ezzel telne. */
const RETRY = 25;
const poll: typeof baseExpect.poll = (actual, options) => baseExpect.poll(actual, { intervals: [RETRY], ...(typeof options === 'string' ? { message: options } : options) });
export const expect: typeof baseExpect = new Proxy(baseExpect, { get: (target, key) => key === 'poll' ? poll : Reflect.get(target, key) });

/** Ide kerülnek a tesztböngészők profiljai. Bármikor törölhető: a következő futás újra megtölti. */
const PROFILES = 'node_modules/.cache/e2e-browser';
/** Ennyi árnyaló fér a memóriába és a lemezre. Az alapérték kicsi: a bánya árnyalói kiszorítanák a többit. */
const PROGRAMS_KB = 256 * 1024;
const running = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch { return false; } };

/** Az első szabad profil. Egyszerre több futás is mehet, egy profilt viszont csak egy böngésző használhat. */
function claim(): { dir: string; free: () => void } {
  for (let i = 0; ; i++) {
    const dir = `${PROFILES}/${i}`, lock = `${dir}.lock`;
    mkdirSync(dir, { recursive: true });
    for (let tries = 0; tries < 2; tries++) {
      try { writeFileSync(lock, String(process.pid), { flag: 'wx' }); return { dir, free: () => rmSync(lock, { force: true }) }; }
      catch { if (running(Number(readFileSync(lock, 'utf8')) || process.pid)) break; rmSync(lock, { force: true }); }
    }
  }
}

/**
 * Futónként egy böngésző, megőrzött profillal. A lefordított árnyalók így megmaradnak: enélkül minden teszt
 * elölről fordítja mindet, és ez a futás idejének és a processzor terhelésének a java. Más nem marad meg:
 * a tárhely minden teszt előtt üres, a letöltött fájlokat pedig nem őrzi.
 */
export const test = base.extend<object, { kept: BrowserContext }>({
  kept: [async ({ launchOptions }, use, { project }) => {
    const { dir, free } = claim();
    const context = await chromium.launchPersistentContext(dir, { ...launchOptions, args: [...(launchOptions.args ?? []), '--disk-cache-size=1', `--gpu-program-cache-size-kb=${PROGRAMS_KB}`, `--gpu-disk-cache-size-kb=${PROGRAMS_KB}`], baseURL: project.use.baseURL, viewport: project.use.viewport });
    await use(context);
    await context.close();
    free();
  }, { scope: 'worker' }],

  /**
   * Szimulált egérzár. A valódi requestPointerLock fej nélkül is a Windows egérmutatóját
   * kezelné, és tesztfutás közben zavarná a felhasználót (lásd CLAUDE.md).
   */
  page: async ({ kept, viewport, baseURL }, use) => {
    const page = await kept.newPage();
    if (viewport) await page.setViewportSize(viewport);
    const session = await kept.newCDPSession(page);
    // Nem „all”: az az árnyalókat is törölhetné.
    await session.send('Storage.clearDataForOrigin', { origin: new URL(baseURL!).origin, storageTypes: 'local_storage,indexeddb,cache_storage,service_workers,cookies' });
    await session.detach();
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
    await page.close();
  },
});

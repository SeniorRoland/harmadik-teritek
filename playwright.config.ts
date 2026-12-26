import { defineConfig } from '@playwright/test';

/** Windowson a videókártya rajzol, fej nélkül: gyors, és alig terheli a processzort. Máshol, vagy `SOFTWARE_GL=1` mellett a processzor. */
export const SOFTWARE_GL = process.platform !== 'win32' || process.env.SOFTWARE_GL === '1';

export default defineConfig({
  testDir: 'tests/e2e',
  // Ha a processzor rajzol, egy kép akár egy másodperc.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: 4,
  outputDir: 'test-results',
  use: {
    baseURL: 'http://localhost:5173',
    viewport: { width: 960, height: 540 },
    launchOptions: {
      // Csak akkor kell, ha nem a Playwright saját böngészőjét használod.
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: SOFTWARE_GL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--force_high_performance_gpu'],
    },
  },
  webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: true },
});

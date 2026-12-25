import { defineConfig } from 'vitest/config';

export default defineConfig({
  assetsInclude: ['**/*.glb'], // a tesztek így olvassák a modellek fejlécét
  server: { port: 5173, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  test: { include: ['tests/unit/**/*.test.ts'] },
});

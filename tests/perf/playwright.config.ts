import base from '../../playwright.config';

/** Képkockaidő valódi videókártyán, 1080p-ben, fej nélkül. Nem része a teszteknek: a gép közben ne dolgozzon mást. */
export default {
  ...base, testDir: '.', workers: 1, outputDir: '../../test-results/perf',
  use: {
    ...base.use, viewport: { width: 1920, height: 1080 },
    launchOptions: { ...base.use!.launchOptions, args: ['--use-angle=d3d11', '--force_high_performance_gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit'] },
  },
};

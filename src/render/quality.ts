export type QualityLevel = 'low' | 'medium' | 'high';

export interface QualityPreset { ao: 'off' | 'half' | 'full'; shadowMapSize: number; maxPixelRatio: number }

export const QUALITY: Readonly<Record<QualityLevel, QualityPreset>> = {
  low: { ao: 'off', shadowMapSize: 1024, maxPixelRatio: 1 },
  medium: { ao: 'half', shadowMapSize: 2048, maxPixelRatio: 1.25 },
  high: { ao: 'full', shadowMapSize: 2048, maxPixelRatio: 1.5 },
};

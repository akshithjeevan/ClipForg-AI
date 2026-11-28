import { describe, it, expect } from 'vitest';
import { calculateReframeFilter } from '@clipforge/video-engine';

describe('Video Engine - Reframe Filter', () => {
  it('should calculate 9:16 crop filter for 16:9 input (1920x1080)', () => {
    const result = calculateReframeFilter(1920, 1080, '9:16', 50);
    expect(result.targetWidth).toBe(1080);
    expect(result.targetHeight).toBe(1920);
    // Crop width = 1080 * 9/16 = 608
    expect(result.filterGraph).toContain('crop=608:1080:656:0,scale=1080:1920');
  });

  it('should calculate 1:1 square crop filter for 1920x1080', () => {
    const result = calculateReframeFilter(1920, 1080, '1:1', 50);
    expect(result.targetWidth).toBe(1080);
    expect(result.targetHeight).toBe(1080);
    expect(result.filterGraph).toContain('crop=1080:1080:420:0,scale=1080:1080');
  });

  it('should support custom crop center percent', () => {
    const leftCrop = calculateReframeFilter(1920, 1080, '9:16', 0);
    const rightCrop = calculateReframeFilter(1920, 1080, '9:16', 100);

    expect(leftCrop.filterGraph).toContain('crop=608:1080:0:0');
    expect(rightCrop.filterGraph).toContain('crop=608:1080:1312:0');
  });
});


import { describe, it, expect } from 'vitest';
import { PLANS } from '../src/services/billingService';

describe('Billing Service - Subscription Plans', () => {
  it('should contain valid Free, Starter, and Pro plan configurations', () => {
    expect(PLANS.free).toBeDefined();
    expect(PLANS.starter).toBeDefined();
    expect(PLANS.pro).toBeDefined();

    expect(PLANS.free.watermark).toBe(true);
    expect(PLANS.starter.watermark).toBe(false);
    expect(PLANS.pro.watermark).toBe(false);

    expect(PLANS.free.monthlyMinutes).toBe(60);
    expect(PLANS.starter.monthlyMinutes).toBe(200);
    expect(PLANS.pro.monthlyMinutes).toBe(600);
  });
});


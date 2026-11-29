import { describe, it, expect } from 'vitest';
import { calculatePricing, resolveAnchorCPM, CPM_TIERS, MIN_QUOTE_FEE, type PricingInput } from './pricing';
import type { Profile } from './supabase';

const profileWith = (overrides: Partial<Profile>): Profile =>
  ({
    cpm_tier: 'conservative',
    cpm_custom: null,
    youtube_avg_views: 0,
    youtube_shorts_avg_views: 0,
    tiktok_avg_views: 100_000,
    instagram_avg_views: 0,
    include_youtube_longform: true,
    ...overrides,
  }) as Profile;

const quote = (profile: Profile, extra: Partial<PricingInput> = {}) =>
  calculatePricing({
    profile,
    shortFormPosts: { youtube: 0, tiktok: 1, instagram: 0 },
    longFormPosts: 0,
    longFormFactor: 'mention',
    objective: 'Awareness',
    ...extra,
  });

describe('resolveAnchorCPM', () => {
  it('uses the chosen tier', () => {
    for (const tier of Object.keys(CPM_TIERS) as (keyof typeof CPM_TIERS)[]) {
      expect(resolveAnchorCPM({ cpm_tier: tier, cpm_custom: null })).toBe(CPM_TIERS[tier]);
    }
  });

  it('uses the custom CPM, falling back to conservative when it is empty', () => {
    expect(resolveAnchorCPM({ cpm_tier: 'custom', cpm_custom: 55 })).toBe(55);
    expect(resolveAnchorCPM({ cpm_tier: 'custom', cpm_custom: null })).toBe(CPM_TIERS.conservative);
  });
});

describe('calculatePricing', () => {
  // 100k views, Awareness (1.0 / 1.0 / 1.1), no add-ons.
  it('anchors Standard on the chosen tier, with Low at 0.5x and Stretch at 1.5x', () => {
    expect(quote(profileWith({ cpm_tier: 'conservative' }))).toMatchObject({ low: 500, standard: 1000, stretch: 1650 });
    expect(quote(profileWith({ cpm_tier: 'standard' }))).toMatchObject({ low: 1000, standard: 2000, stretch: 3300 });
    expect(quote(profileWith({ cpm_tier: 'specialized' }))).toMatchObject({ low: 2000, standard: 4000, stretch: 6600 });
  });

  it('gives different tiers different quotes', () => {
    const tiers = ['conservative', 'standard', 'premium', 'specialized'] as const;
    const standards = tiers.map((t) => quote(profileWith({ cpm_tier: t })).standard);
    expect(new Set(standards).size).toBe(tiers.length);
  });

  it('spreads a custom CPM across Low, Standard and Stretch', () => {
    expect(quote(profileWith({ cpm_tier: 'custom', cpm_custom: 25 }))).toMatchObject({ low: 1250, standard: 2500, stretch: 4125 });
  });

  it('never quotes below the minimum fee', () => {
    const small = quote(profileWith({ tiktok_avg_views: 800 }));
    expect(small.low).toBe(MIN_QUOTE_FEE);
    expect(small.standard).toBe(MIN_QUOTE_FEE);
    expect(small.stretch).toBe(MIN_QUOTE_FEE);
    expect(small.breakdown.minimumApplied).toBe(true);
  });

  it('leaves quotes above the minimum alone', () => {
    const big = quote(profileWith({ cpm_tier: 'standard' }));
    expect(big.breakdown.minimumApplied).toBe(false);
    expect(big.low).toBe(1000);
  });

  it('lets the minimum fee be overridden or turned off', () => {
    expect(quote(profileWith({ tiktok_avg_views: 800 }), { minimumFee: 100 }).low).toBe(100);
    expect(quote(profileWith({ tiktok_avg_views: 800 }), { minimumFee: 0 }).low).toBe(4);
  });
});

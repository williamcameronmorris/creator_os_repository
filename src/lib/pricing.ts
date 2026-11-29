import { Profile } from './supabase';

export const CPM_TIERS = {
  conservative: 10,
  standard: 20,
  premium: 30,
  specialized: 40,
};

// The creator's chosen tier (or custom CPM) anchors the Standard quote.
// Low and Stretch sit at a fixed band around it. 0.5 / 1.5 keeps the spread
// the calculator always had (a Standard-tier creator still gets $10 / $20 / $30).
export const QUOTE_BAND = {
  low: 0.5,
  stretch: 1.5,
};

// No quote goes below this, so a small channel never gets a few-dollar number.
// Applied to each final quote (low, standard and stretch) after add-ons.
export const MIN_QUOTE_FEE = 250;

export function resolveAnchorCPM(profile: Pick<Profile, 'cpm_tier' | 'cpm_custom'>): number {
  if (profile.cpm_tier === 'custom') {
    return profile.cpm_custom && profile.cpm_custom > 0 ? profile.cpm_custom : CPM_TIERS.conservative;
  }
  return CPM_TIERS[profile.cpm_tier as keyof typeof CPM_TIERS] ?? CPM_TIERS.conservative;
}

export const OBJECTIVE_MULTIPLIERS = {
  Awareness: { default: 1.0, low: 1.0, high: 1.1 },
  Repurposing: { default: 1.15, low: 1.1, high: 1.3 },
  Conversion: { default: 1.1, low: 1.05, high: 1.25 },
};

export const LONG_FORM_FACTORS = {
  mention: 1.0,
  adSpot: 1.15,
  dedicated: 1.75,
};

export const PAID_USAGE_RATES = {
  30: { low: 0.1, high: 0.2 },
  60: { low: 0.2, high: 0.35 },
  180: { low: 0.45, high: 0.75 },
};

export const WHITELISTING_RATES = {
  30: { low: 0.15, high: 0.25 },
  60: { low: 0.25, high: 0.4 },
  180: { low: 0.5, high: 0.9 },
};

export const EXCLUSIVITY_RATES = {
  loose: { low: 0.1, high: 0.15 },
  tight: { low: 0.15, high: 0.25 },
};

export const RUSH_RATES = {
  Standard: { low: 0.25, high: 0.5 },
  Extreme: { low: 0.75, high: 1.5 },
};

export type PricingInput = {
  profile: Profile;
  shortFormPosts: {
    youtube: number;
    tiktok: number;
    instagram: number;
  };
  longFormPosts: number;
  longFormFactor: keyof typeof LONG_FORM_FACTORS;
  objective: keyof typeof OBJECTIVE_MULTIPLIERS;
  paidUsageDays?: number;
  whitelistingDays?: number;
  exclusivityType?: 'loose' | 'tight';
  exclusivityMonths?: number;
  rushLevel?: 'None' | 'Standard' | 'Extreme';
  /** Overrides MIN_QUOTE_FEE. Pass 0 to turn the floor off. */
  minimumFee?: number;
};

export type PricingOutput = {
  low: number;
  standard: number;
  stretch: number;
  breakdown: {
    expectedViews: number;
    anchorCPM: number;
    minimumFee: number;
    minimumApplied: boolean;
    baseFee: {
      low: number;
      standard: number;
      stretch: number;
    };
    addOns: {
      paidUsage: { low: number; high: number };
      whitelisting: { low: number; high: number };
      exclusivity: { low: number; high: number };
      rush: { low: number; high: number };
    };
  };
};

// Note: the legacy follower-count `calculateRate` helper was not restored —
// nothing in Patra v1 calls it; the CPM-based `calculatePricing` is the engine.

export function calculatePricing(input: PricingInput): PricingOutput {
  const { profile, shortFormPosts, longFormPosts, longFormFactor, objective, paidUsageDays, whitelistingDays, exclusivityType, exclusivityMonths, rushLevel, minimumFee = MIN_QUOTE_FEE } = input;

  const expectedShortViews =
    shortFormPosts.youtube * profile.youtube_shorts_avg_views +
    shortFormPosts.tiktok * profile.tiktok_avg_views +
    shortFormPosts.instagram * profile.instagram_avg_views;

  const expectedLongViews = (profile.include_youtube_longform ?? true)
    ? longFormPosts * profile.youtube_avg_views * LONG_FORM_FACTORS[longFormFactor]
    : 0;

  const totalExpectedViews = expectedShortViews + expectedLongViews;

  const anchorCPM = resolveAnchorCPM(profile);
  const objectiveMultiplier = OBJECTIVE_MULTIPLIERS[objective];
  const thousands = totalExpectedViews / 1000;

  const baseFeeLow = thousands * anchorCPM * QUOTE_BAND.low * objectiveMultiplier.low;
  const baseFeeStandard = thousands * anchorCPM * objectiveMultiplier.default;
  const baseFeeStretch = thousands * anchorCPM * QUOTE_BAND.stretch * objectiveMultiplier.high;

  const addOns = {
    paidUsage: { low: 0, high: 0 },
    whitelisting: { low: 0, high: 0 },
    exclusivity: { low: 0, high: 0 },
    rush: { low: 0, high: 0 },
  };

  if (paidUsageDays && paidUsageDays > 0) {
    const closestDuration = [30, 60, 180].reduce((prev, curr) =>
      Math.abs(curr - paidUsageDays) < Math.abs(prev - paidUsageDays) ? curr : prev
    ) as keyof typeof PAID_USAGE_RATES;
    const rate = PAID_USAGE_RATES[closestDuration];
    addOns.paidUsage.low = baseFeeLow * rate.low;
    addOns.paidUsage.high = baseFeeStretch * rate.high;
  }

  if (whitelistingDays && whitelistingDays > 0) {
    const closestDuration = [30, 60, 180].reduce((prev, curr) =>
      Math.abs(curr - whitelistingDays) < Math.abs(prev - whitelistingDays) ? curr : prev
    ) as keyof typeof WHITELISTING_RATES;
    const rate = WHITELISTING_RATES[closestDuration];
    addOns.whitelisting.low = baseFeeLow * rate.low;
    addOns.whitelisting.high = baseFeeStretch * rate.high;
  }

  if (exclusivityType && exclusivityMonths && exclusivityMonths > 0) {
    const rate = EXCLUSIVITY_RATES[exclusivityType];
    addOns.exclusivity.low = baseFeeLow * rate.low * exclusivityMonths;
    addOns.exclusivity.high = baseFeeStretch * rate.high * exclusivityMonths;
  }

  if (rushLevel && rushLevel !== 'None') {
    const rate = RUSH_RATES[rushLevel];
    addOns.rush.low = baseFeeLow * rate.low;
    addOns.rush.high = baseFeeStretch * rate.high;
  }

  const totalLow = baseFeeLow + addOns.paidUsage.low + addOns.whitelisting.low + addOns.exclusivity.low + addOns.rush.low;
  const totalStandard = baseFeeStandard + (addOns.paidUsage.low + addOns.paidUsage.high) / 2 + (addOns.whitelisting.low + addOns.whitelisting.high) / 2 + (addOns.exclusivity.low + addOns.exclusivity.high) / 2 + (addOns.rush.low + addOns.rush.high) / 2;
  const totalStretch = baseFeeStretch + addOns.paidUsage.high + addOns.whitelisting.high + addOns.exclusivity.high + addOns.rush.high;

  const floor = Math.max(0, minimumFee);
  const low = Math.max(Math.round(totalLow), floor);
  const standard = Math.max(Math.round(totalStandard), floor);
  const stretch = Math.max(Math.round(totalStretch), floor);
  const minimumApplied = floor > 0 && Math.round(totalLow) < floor;

  return {
    low,
    standard,
    stretch,
    breakdown: {
      expectedViews: Math.round(totalExpectedViews),
      anchorCPM,
      minimumFee: floor,
      minimumApplied,
      baseFee: {
        low: Math.round(baseFeeLow),
        standard: Math.round(baseFeeStandard),
        stretch: Math.round(baseFeeStretch),
      },
      addOns,
    },
  };
}

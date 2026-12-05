import { supabase } from './supabase';

/**
 * Public media kit: types, fetchers and number formatting.
 *
 * The public page talks ONLY to the public-media-kit edge function, never to
 * tables. That function is the single whitelisted read path into a creator's
 * numbers; see supabase/functions/public-media-kit/index.ts.
 */

export interface PublicKitPlatform {
  platform: string;
  handle: string | null;
  url: string | null;
  followers: number | null;
  followers_source: 'synced' | 'manual' | null;
  followers_as_of: string | null;
  growth_30d_pct: number | null;
  engagement_rate: number | null;
  /** All-time count from a direct grant or the creator's own figure; null when neither exists. */
  total_posts: number | null;
  /** Median views over the last 90 days (or the last twenty posts with views). */
  median_views: number | null;
  /** @deprecated Old name for median_views; the function still sends both. */
  avg_views?: number | null;
  as_of: string | null;
}

export interface PublicKitRate {
  label: string;
  description: string | null;
  price_cents: number | null;
  price_prefix: string | null;
  currency: string;
  platform: string | null;
  /** A package offer, set apart on the page. Optional: older functions don't send it. */
  is_bundle?: boolean;
}

export type DealType = 'ugc' | 'sponsorship' | 'affiliate' | 'gifted';

/** A brand the creator has worked with. Links are http(s) only by the time they get here. */
export interface PublicKitPartner {
  name: string;
  logo_url: string | null;
  website_url: string | null;
  deal_type: DealType | null;
  year: number | null;
  post_url: string | null;
}

export const DEAL_TYPE_LABEL: Record<DealType, string> = {
  ugc: 'UGC',
  sponsorship: 'Sponsorship',
  affiliate: 'Affiliate',
  gifted: 'Gifted',
};

export interface PublicKitPost {
  platform: string;
  thumbnail_url: string;
  permalink: string | null;
  published_at: string | null;
  metric_label: 'views' | 'likes';
  metric_value: number;
  /** Optional: older functions don't send these. */
  views?: number | null;
  likes?: number | null;
  title?: string | null;
}

export interface PublicKit {
  kit: {
    slug: string;
    display_name: string | null;
    headline: string | null;
    bio: string | null;
    avatar_url: string | null;
    location: string | null;
    website: string | null;
    theme: string;
    /** Niche chips under the name. Optional: older functions don't send it. */
    tags?: string[];
    /** Newsletter size the creator typed, when shown. Optional: older functions don't send it. */
    email_list?: { subscribers: number; as_of: string | null } | null;
    contact: { mode: 'form' | 'email' | 'link'; label: string; email: string | null; url: string | null };
  };
  totals: { followers: number };
  platforms: PublicKitPlatform[];
  rates: PublicKitRate[];
  /** Optional: a function deployed before this field existed does not send it. */
  partners?: PublicKitPartner[];
  /** Candidates, a few more than the limit, so a dead thumbnail can be dropped without a gap. */
  top_posts: PublicKitPost[];
  top_posts_limit: number;
  stats_as_of: string | null;
  stats_stale: boolean;
  /** True when the viewer is the kit's owner; those visits are not counted. */
  is_owner?: boolean;
}

export interface LeadInput {
  brand_name: string;
  contact_name: string;
  contact_email: string;
  budget_tier: string;
  message: string;
  /** Honeypot. Always empty from a real browser. */
  website: string;
}

const FN_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/public-media-kit`;
const HEADERS = { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string };

/** Null when the kit does not exist or is not published. */
export async function fetchPublicKit(slug: string): Promise<PublicKit | null> {
  // The session rides along when there is one, so the function can tell an
  // owner's own visit from a brand's and leave it out of the view count.
  const headers: Record<string, string> = { ...HEADERS };
  try {
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) headers.Authorization = `Bearer ${data.session.access_token}`;
  } catch {
    // signed out, or storage unavailable: a plain visitor
  }
  // no-store: the owner opens this seconds after publishing; a cached miss
  // would say "not published" for a minute.
  const res = await fetch(`${FN_URL}?slug=${encodeURIComponent(slug)}`, { headers, cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Could not load this media kit (${res.status})`);
  return (await res.json()) as PublicKit;
}

export async function submitLead(slug: string, lead: LeadInput): Promise<void> {
  const res = await fetch(`${FN_URL}/lead`, {
    method: 'POST',
    headers: { ...HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify({ slug, ...lead }),
  });
  if (res.ok) return;
  let detail = '';
  try {
    detail = ((await res.json()) as { error?: string }).error ?? '';
  } catch {
    // no body
  }
  throw new Error(detail || `Could not send (${res.status})`);
}

/** 146119 → "146K", 30500 → "30.5K", 1250000 → "1.3M", 999 → "999". */
export function fmtCompact(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const abs = Math.abs(n);
  const trim = (s: string) => s.replace(/\.0$/, '');
  if (abs < 1000) return String(Math.round(n));
  if (abs < 100_000) return `${trim((n / 1000).toFixed(1))}K`;
  if (abs < 1_000_000) return `${Math.round(n / 1000)}K`;
  return `${trim((n / 1_000_000).toFixed(1))}M`;
}

/** 1.52 → "+1.5%", -0.34 → "-0.3%", 0 → "0%". */
export function fmtPct(n: number): string {
  const r = Math.round(n * 10) / 10;
  if (r === 0) return '0%';
  return `${r > 0 ? '+' : ''}${r.toFixed(1)}%`;
}

/** 50000 → "$500", 125050 → "$1,250.50"; null → "Inquire"; prefix "from" → "from $250". */
export function fmtMoney(cents: number | null, currency = 'USD', prefix: string | null = null): string {
  if (cents == null) return 'Inquire';
  const whole = cents % 100 === 0;
  const amount = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(cents / 100);
  return prefix ? `${prefix} ${amount}` : amount;
}

/** "2026-07-04" or an ISO timestamp → "Jul 4, 2026". */
export function fmtDate(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/** ['Instagram'] → "Instagram"; two → "A and B"; three or more with the Oxford comma. */
export function listJoin(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

/** "Guitar Dave" → { lead: 'Guitar', last: 'Dave' }; one word → { lead: 'Cam', last: '' }. */
export function splitName(name: string): { lead: string; last: string } {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return { lead: parts[0] ?? '', last: '' };
  return { lead: parts.slice(0, -1).join(' '), last: parts[parts.length - 1] };
}

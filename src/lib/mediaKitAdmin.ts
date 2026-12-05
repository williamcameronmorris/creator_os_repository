import { supabase } from './supabase';
import type { DealType } from './mediaKit';

/**
 * Owner-side media kit helpers: the editor and the leads inbox.
 *
 * Everything here goes through supabase-js as the signed-in user, so RLS
 * (owner-only + brand isolation) is the guard. The PUBLIC read is elsewhere
 * (src/lib/mediaKit.ts → the public-media-kit function).
 */

export const SLUG_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,31}$/;

/** Platforms a kit can show, in display order. */
export const KIT_PLATFORMS = ['instagram', 'youtube', 'tiktok', 'threads', 'facebook', 'x', 'bluesky'] as const;

/** Platforms whose follower count the app can sync itself (direct grants on the default brand). */
export const SYNCED_FOLLOWER_PLATFORMS = new Set(['instagram', 'youtube']);

export interface KitPlatformConfig {
  platform: string;
  visible: boolean;
  show_followers: boolean;
  show_growth: boolean;
  show_engagement: boolean;
  show_avg_views: boolean;
  followers_override: number | null;
  followers_override_at: string | null;
  /** All-time post count, for platforms the app cannot ask. */
  posts_override: number | null;
}

export type ContactMode = 'form' | 'email' | 'link';

export interface MediaKitRow {
  id: string;
  user_id: string;
  brand_id: string;
  slug: string;
  is_published: boolean;
  display_name: string | null;
  headline: string | null;
  bio: string | null;
  avatar_url: string | null;
  location: string | null;
  website: string | null;
  platforms: KitPlatformConfig[];
  show_top_posts: boolean;
  top_posts_limit: number;
  contact_mode: ContactMode;
  contact_email: string | null;
  contact_url: string | null;
  contact_label: string;
  stale_after_days: number;
  tags: string[];
  email_subscribers: number | null;
  email_subscribers_at: string | null;
  show_email_list: boolean;
  view_count: number;
  updated_at: string;
}

export interface MediaKitRateRow {
  id?: string;
  label: string;
  description: string | null;
  price_cents: number | null;
  price_prefix: string | null;
  currency: string;
  platform: string | null;
  sort_order: number;
  is_visible: boolean;
  is_bundle: boolean;
}

export interface MediaKitPartnerRow {
  id?: string;
  name: string;
  logo_url: string | null;
  website_url: string | null;
  deal_type: DealType | null;
  year: number | null;
  post_url: string | null;
  sort_order: number;
  is_visible: boolean;
}

export const DEAL_TYPES: DealType[] = ['ugc', 'sponsorship', 'affiliate', 'gifted'];

export interface MediaKitLeadRow {
  id: string;
  brand_name: string | null;
  contact_name: string | null;
  contact_email: string;
  budget_tier: string | null;
  message: string | null;
  status: 'new' | 'read' | 'converted' | 'spam';
  converted_prospect_id: string | null;
  created_at: string;
}

const KIT_SELECT =
  'id, user_id, brand_id, slug, is_published, display_name, headline, bio, avatar_url, location, website, ' +
  'platforms, show_top_posts, top_posts_limit, contact_mode, contact_email, contact_url, contact_label, ' +
  'stale_after_days, tags, email_subscribers, email_subscribers_at, show_email_list, view_count, updated_at';

const RATE_SELECT = 'id, label, description, price_cents, price_prefix, currency, platform, sort_order, is_visible, is_bundle';

const PARTNER_SELECT = 'id, name, logo_url, website_url, deal_type, year, post_url, sort_order, is_visible';

/** "Hey Cam!" → "hey-cam". Pads to the 3-char minimum so a short brand name still yields a valid slug. */
export function slugFromName(name: string): string {
  let s = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/, '');
  if (s.length < 3) s = (s + '-kit').slice(0, 32);
  return s;
}

function defaultConfig(platform: string): KitPlatformConfig {
  return {
    platform,
    visible: true,
    show_followers: true,
    // Off by default: a dip reads badly to a brand, so growth is something a
    // creator opts into, not something they find on their page.
    show_growth: false,
    show_engagement: true,
    show_avg_views: true,
    followers_override: null,
    followers_override_at: null,
    posts_override: null,
  };
}

/**
 * Stored configs first, in their stored order, then any connected platform
 * that has no config yet (visible by default), then the remaining known
 * platforms hidden. Unknown keys in stored JSON are dropped; missing keys
 * take the defaults, so an older row never breaks the editor.
 */
export function normalizeConfigs(raw: unknown, connectedPlatforms: string[]): KitPlatformConfig[] {
  const out: KitPlatformConfig[] = [];
  const seen = new Set<string>();
  const stored = Array.isArray(raw) ? (raw as Partial<KitPlatformConfig>[]) : [];
  for (const c of stored) {
    if (!c || typeof c.platform !== 'string' || seen.has(c.platform)) continue;
    const d = defaultConfig(c.platform);
    out.push({
      platform: c.platform,
      visible: c.visible ?? d.visible,
      show_followers: c.show_followers ?? d.show_followers,
      show_growth: c.show_growth ?? d.show_growth,
      show_engagement: c.show_engagement ?? d.show_engagement,
      show_avg_views: c.show_avg_views ?? d.show_avg_views,
      followers_override: typeof c.followers_override === 'number' ? c.followers_override : null,
      followers_override_at: typeof c.followers_override_at === 'string' ? c.followers_override_at : null,
      posts_override: typeof c.posts_override === 'number' ? c.posts_override : null,
    });
    seen.add(c.platform);
  }
  for (const p of connectedPlatforms) {
    if (seen.has(p)) continue;
    out.push(defaultConfig(p));
    seen.add(p);
  }
  for (const p of KIT_PLATFORMS) {
    if (seen.has(p)) continue;
    out.push({ ...defaultConfig(p), visible: false });
    seen.add(p);
  }
  return out;
}

/** "500" → 50000, "1,250.50" → 125050, "" → null. Money stays in integer cents. */
export function dollarsToCents(input: string): number | null {
  const s = input.replace(/[^0-9.]/g, '');
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function centsToDollars(cents: number | null): string {
  if (cents == null) return '';
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

/**
 * What a creator types into a link field → what the page can safely link to.
 * "fender.com" → "https://fender.com/", "" → null, "javascript:…" → null.
 * The table's CHECK constraints and the public function enforce http(s) too;
 * this keeps the editor from saving something they would reject.
 */
export function normalizeLink(input: string | null | undefined): string | null {
  const s = (input ?? '').trim();
  if (!s) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s.replace(/^\/+/, '')}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!u.hostname.includes('.')) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** A URL our own upload produced: kept as is if it is http(s), else dropped. */
function uploadedUrl(u: string | null): string | null {
  if (!u) return null;
  try {
    const p = new URL(u).protocol;
    return p === 'https:' || p === 'http:' ? u : null;
  } catch {
    return null;
  }
}

export const MAX_KIT_TAGS = 6;

/**
 * "Guitar gear, tone demos ,, Gear" → ['Guitar gear', 'tone demos'].
 * Comma-separated, trimmed, de-duplicated without regard to case, at most six
 * of at most 24 characters. Mirrors the public function's cleanTags.
 */
export function parseTags(input: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of input.split(',')) {
    const t = raw.trim().replace(/\s+/g, ' ').slice(0, 24).trim();
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
    if (out.length >= MAX_KIT_TAGS) break;
  }
  return out;
}

/**
 * Partner rows as saved: blank names dropped, text trimmed, links normalized,
 * order taken from the list. Throws with a sentence the creator can act on
 * when a link they typed cannot be used, rather than silently dropping it.
 */
export function cleanPartners(partners: MediaKitPartnerRow[]): MediaKitPartnerRow[] {
  return partners
    .filter((p) => p.name.trim())
    .map((p, i) => {
      const name = p.name.trim().slice(0, 80);
      const website_url = normalizeLink(p.website_url);
      const post_url = normalizeLink(p.post_url);
      if (p.website_url?.trim() && !website_url) throw new Error(`The website for ${name} isn't a link a brand can open.`);
      if (p.post_url?.trim() && !post_url) throw new Error(`The post link for ${name} isn't a link a brand can open.`);
      return {
        ...(p.id ? { id: p.id } : {}),
        name,
        logo_url: uploadedUrl(p.logo_url),
        website_url,
        deal_type: p.deal_type && DEAL_TYPES.includes(p.deal_type) ? p.deal_type : null,
        year: typeof p.year === 'number' && p.year >= 2000 && p.year <= 2100 ? p.year : null,
        post_url,
        sort_order: i,
        is_visible: p.is_visible,
      };
    });
}

function checkKitImage(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP image.');
  if (file.size > 5 * 1024 * 1024) throw new Error('Keep the image under 5 MB.');
}

async function uploadPublicImage(path: string, file: File): Promise<string> {
  const { data, error } = await supabase.storage.from('avatars').upload(path, file, { cacheControl: '3600', upsert: false });
  if (error) throw new Error(error.message);
  return supabase.storage.from('avatars').getPublicUrl(data.path).data.publicUrl;
}

function imageExt(file: File): string {
  return (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
}

/**
 * The creator image: a logo for a brand like Gibsunday, a headshot for a
 * personal one. A kit page is public and has no session, so this goes to the
 * public `avatars` bucket (images only, 5 MB) under the user's folder, and
 * the returned URL is what the kit stores. The `media` bucket is private and
 * would need a signed link a brand could not get.
 */
export async function uploadKitAvatar(userId: string, brandId: string, file: File): Promise<string> {
  checkKitImage(file);
  return uploadPublicImage(`${userId}/kit/${brandId}-${Date.now()}.${imageExt(file)}`, file);
}

/** A partner's logo. Same public bucket and limits as the kit image, its own folder. */
export async function uploadPartnerLogo(userId: string, brandId: string, file: File): Promise<string> {
  checkKitImage(file);
  return uploadPublicImage(`${userId}/kit/partners/${brandId}-${Date.now()}.${imageExt(file)}`, file);
}

export function kitUrl(slug: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/kit/${slug}`;
}

/** Postgres error → one sentence a creator can act on. */
export function friendlyKitError(err: { code?: string; message?: string } | null | undefined): string {
  if (!err) return 'Something went wrong.';
  if (err.code === '23505') {
    return err.message?.includes('one_per_brand')
      ? 'This brand already has a media kit.'
      : 'That link is already taken. Try another.';
  }
  if (err.code === '23514') return 'Links are 3 to 32 characters: letters, numbers, dashes or underscores.';
  return err.message || 'Something went wrong.';
}

function asKit(row: Record<string, unknown>): MediaKitRow {
  return {
    ...(row as unknown as MediaKitRow),
    platforms: normalizeConfigs(row.platforms, []),
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
    email_subscribers: typeof row.email_subscribers === 'number' ? row.email_subscribers : null,
    email_subscribers_at: typeof row.email_subscribers_at === 'string' ? row.email_subscribers_at : null,
    show_email_list: row.show_email_list !== false,
  };
}

export async function loadKit(brandId: string): Promise<MediaKitRow | null> {
  const { data, error } = await supabase.from('media_kits').select(KIT_SELECT).eq('brand_id', brandId).maybeSingle();
  if (error) throw new Error(friendlyKitError(error));
  return data ? asKit(data as unknown as Record<string, unknown>) : null;
}

export async function createKit(
  userId: string,
  brand: { id: string; name: string },
  slug: string,
  platforms: KitPlatformConfig[],
): Promise<MediaKitRow> {
  const { data, error } = await supabase
    .from('media_kits')
    .insert({ user_id: userId, brand_id: brand.id, slug, display_name: brand.name, platforms })
    .select(KIT_SELECT)
    .single();
  if (error) throw new Error(friendlyKitError(error));
  return asKit(data as unknown as Record<string, unknown>);
}

export type KitPatch = Partial<
  Pick<
    MediaKitRow,
    | 'slug' | 'is_published' | 'display_name' | 'headline' | 'bio' | 'avatar_url' | 'location' | 'website'
    | 'platforms' | 'show_top_posts' | 'top_posts_limit' | 'contact_mode' | 'contact_email' | 'contact_url'
    | 'contact_label' | 'stale_after_days' | 'tags' | 'email_subscribers' | 'email_subscribers_at' | 'show_email_list'
  >
>;

export async function saveKit(id: string, patch: KitPatch): Promise<MediaKitRow> {
  const { data, error } = await supabase.from('media_kits').update(patch).eq('id', id).select(KIT_SELECT).single();
  if (error) throw new Error(friendlyKitError(error));
  return asKit(data as unknown as Record<string, unknown>);
}

export async function listRates(kitId: string): Promise<MediaKitRateRow[]> {
  const { data, error } = await supabase
    .from('media_kit_rates')
    .select(RATE_SELECT)
    .eq('media_kit_id', kitId)
    .order('sort_order', { ascending: true });
  if (error) throw new Error(friendlyKitError(error));
  return (data ?? []) as MediaKitRateRow[];
}

/** Persist the whole rate card: upsert the rows in their current order, delete the removed ones. */
export async function saveRates(
  kit: { id: string; user_id: string; brand_id: string },
  rates: MediaKitRateRow[],
  deletedIds: string[],
): Promise<MediaKitRateRow[]> {
  if (deletedIds.length) {
    const { error } = await supabase.from('media_kit_rates').delete().in('id', deletedIds);
    if (error) throw new Error(friendlyKitError(error));
  }
  const rows = rates
    .filter((r) => r.label.trim())
    .map((r, i) => ({
      ...(r.id ? { id: r.id } : {}),
      media_kit_id: kit.id,
      user_id: kit.user_id,
      brand_id: kit.brand_id,
      label: r.label.trim(),
      description: r.description?.trim() || null,
      price_cents: r.price_cents,
      price_prefix: r.price_prefix || null,
      currency: r.currency || 'USD',
      platform: r.platform || null,
      sort_order: i,
      is_visible: r.is_visible,
      is_bundle: !!r.is_bundle,
    }));
  if (rows.length === 0) return [];
  const { data, error } = await supabase.from('media_kit_rates').upsert(rows, { onConflict: 'id' }).select(RATE_SELECT);
  if (error) throw new Error(friendlyKitError(error));
  return ((data ?? []) as MediaKitRateRow[]).sort((a, b) => a.sort_order - b.sort_order);
}

export async function listPartners(kitId: string): Promise<MediaKitPartnerRow[]> {
  const { data, error } = await supabase
    .from('media_kit_partners')
    .select(PARTNER_SELECT)
    .eq('media_kit_id', kitId)
    .order('sort_order', { ascending: true });
  if (error) throw new Error(friendlyKitError(error));
  return (data ?? []) as MediaKitPartnerRow[];
}

/** Persist the whole partner list, the same way saveRates persists the rate card. */
export async function savePartners(
  kit: { id: string; user_id: string; brand_id: string },
  partners: MediaKitPartnerRow[],
  deletedIds: string[],
): Promise<MediaKitPartnerRow[]> {
  const cleaned = cleanPartners(partners);
  if (deletedIds.length) {
    const { error } = await supabase.from('media_kit_partners').delete().in('id', deletedIds);
    if (error) throw new Error(friendlyKitError(error));
  }
  const rows = cleaned.map((p) => ({ ...p, media_kit_id: kit.id, user_id: kit.user_id, brand_id: kit.brand_id }));
  if (rows.length === 0) return [];
  const { data, error } = await supabase.from('media_kit_partners').upsert(rows, { onConflict: 'id' }).select(PARTNER_SELECT);
  if (error) throw new Error(friendlyKitError(error));
  return ((data ?? []) as MediaKitPartnerRow[]).sort((a, b) => a.sort_order - b.sort_order);
}

export async function listLeads(brandId: string): Promise<MediaKitLeadRow[]> {
  const { data, error } = await supabase
    .from('media_kit_leads')
    .select('id, brand_name, contact_name, contact_email, budget_tier, message, status, converted_prospect_id, created_at')
    .eq('brand_id', brandId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(friendlyKitError(error));
  return (data ?? []) as MediaKitLeadRow[];
}

export async function setLeadStatus(id: string, status: MediaKitLeadRow['status']): Promise<void> {
  const { error } = await supabase.from('media_kit_leads').update({ status }).eq('id', id);
  if (error) throw new Error(friendlyKitError(error));
}

/**
 * The deliberate click that moves an inbound lead into the CRM. The prospect
 * keeps brand_prospects' default status and is tagged so it is findable;
 * the lead is stamped with the prospect id so it cannot be converted twice.
 */
export async function convertLead(lead: MediaKitLeadRow, ctx: { userId: string; brandId: string }): Promise<string> {
  const { data, error } = await supabase
    .from('brand_prospects')
    .insert({
      user_id: ctx.userId,
      brand_id: ctx.brandId,
      brand_name: lead.brand_name?.trim() || lead.contact_email,
      contact_name: lead.contact_name,
      contact_email: lead.contact_email,
      budget_tier: lead.budget_tier,
      notes: lead.message,
      tags: ['inbound', 'media-kit'],
    })
    .select('id')
    .single();
  if (error) throw new Error(friendlyKitError(error));
  const prospectId = (data as { id: string }).id;
  const { error: leadErr } = await supabase
    .from('media_kit_leads')
    .update({ status: 'converted', converted_prospect_id: prospectId })
    .eq('id', lead.id);
  if (leadErr) throw new Error(friendlyKitError(leadErr));
  return prospectId;
}

/**
 * Brands a creator has worked with, as the public kit shows them.
 *
 * Pure on purpose, so it runs under vitest as well as Deno. Every URL is
 * re-checked here even though the table's CHECK constraints already require
 * http(s): this payload lands on a public page, and a javascript: link is
 * one bad row away from running on a brand's browser.
 */

export const DEAL_TYPES = ["ugc", "sponsorship", "affiliate", "gifted"] as const;
export type DealType = (typeof DEAL_TYPES)[number];

/** Most a kit will show. A wall of logos stops reading as proof. */
export const MAX_PARTNERS = 40;

export interface PartnerRow {
  name: string | null;
  logo_url: string | null;
  website_url: string | null;
  deal_type: string | null;
  year: number | null;
  post_url: string | null;
}

export interface PublicPartner {
  name: string;
  logo_url: string | null;
  website_url: string | null;
  deal_type: DealType | null;
  year: number | null;
  post_url: string | null;
}

/** The URL if it parses and is http or https; null for anything else. */
export function safeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s) return null;
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Rows arrive visible and in sort order; drop the unusable ones and whitelist the fields. */
export function toPublicPartners(rows: PartnerRow[]): PublicPartner[] {
  const out: PublicPartner[] = [];
  for (const r of rows) {
    const name = typeof r.name === "string" ? r.name.trim().slice(0, 80) : "";
    if (!name) continue;
    const deal = (DEAL_TYPES as readonly string[]).includes(r.deal_type ?? "") ? (r.deal_type as DealType) : null;
    const year = typeof r.year === "number" && Number.isInteger(r.year) && r.year >= 2000 && r.year <= 2100 ? r.year : null;
    out.push({
      name,
      logo_url: safeHttpUrl(r.logo_url),
      website_url: safeHttpUrl(r.website_url),
      deal_type: deal,
      year,
      post_url: safeHttpUrl(r.post_url),
    });
    if (out.length >= MAX_PARTNERS) break;
  }
  return out;
}

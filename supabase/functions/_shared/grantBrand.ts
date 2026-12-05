/**
 * Which brand a direct platform grant (the OAuth token on profiles) belongs to.
 *
 * A user holds one direct grant per platform, but can run several brands. The
 * sync used to credit that grant to the default brand unconditionally, so a
 * creator whose YouTube grant is their personal channel saw that channel's
 * subscriber count on their main brand's media kit.
 *
 * The rule: the brand whose mapped account (brand_social_accounts, from Post
 * for Me) on that platform has the same name as the granted account wins. If
 * no brand maps that platform at all, the default brand keeps the old
 * behaviour. If brands map the platform but none matches, the grant belongs to
 * nobody we can name, and null tells the caller not to write follower numbers.
 */

export interface GrantBrand {
  id: string;
  is_default: boolean;
}

export interface GrantAccount {
  brand_id: string;
  platform: string;
  username: string | null;
}

function norm(s: string | null | undefined): string {
  return (s ?? "").trim().replace(/^@/, "").toLowerCase();
}

export function brandForGrant(
  brands: GrantBrand[],
  accounts: GrantAccount[],
  platform: string,
  grantNames: (string | null | undefined)[],
): string | null {
  const own = new Set(brands.map((b) => b.id));
  const mapped = accounts.filter((a) => a.platform === platform && own.has(a.brand_id));
  const names = new Set(grantNames.map(norm).filter(Boolean));
  const match = mapped.find((a) => names.has(norm(a.username)));
  if (match) return match.brand_id;
  if (mapped.length === 0) return brands.find((b) => b.is_default)?.id ?? null;
  return null;
}

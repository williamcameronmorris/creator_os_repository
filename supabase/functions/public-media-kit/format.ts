/**
 * Small text shapers for the public kit payload. Pure, so vitest covers them.
 */

export const MAX_TAGS = 6;
const MAX_TAG_LEN = 24;
const MAX_TITLE_LEN = 90;

/** Trimmed, de-duplicated (case-insensitive), non-empty, capped tags. */
export function cleanTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const t of raw) {
    if (typeof t !== "string") continue;
    const s = t.trim().replace(/\s+/g, " ").slice(0, MAX_TAG_LEN).trim();
    const key = s.toLowerCase();
    if (!s || seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}

/**
 * A one-line title for a post card: the post's own title when it has one
 * (YouTube), else the first line of the caption. Links and trailing hashtags
 * are dropped; a title that ends up empty is null.
 */
export function postTitle(title: string | null | undefined, caption: string | null | undefined): string | null {
  const pick = (s: string | null | undefined) => {
    if (typeof s !== "string") return "";
    const line = s.split(/\r?\n/).map((l) => l.trim()).find((l) => l.length > 0) ?? "";
    return line
      .replace(/https?:\/\/\S+/g, "")
      .replace(/(\s*#[\p{L}\p{N}_]+)+\s*$/u, "")
      .replace(/\s+/g, " ")
      .trim();
  };
  const s = pick(title) || pick(caption);
  if (!s) return null;
  return s.length > MAX_TITLE_LEN ? `${s.slice(0, MAX_TITLE_LEN - 1).trimEnd()}…` : s;
}

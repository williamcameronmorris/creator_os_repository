import { useState } from 'react';
import { DEAL_TYPE_LABEL, type PublicKitPartner } from '../../lib/mediaKit';

/**
 * Brands the creator has worked with, as a logo strip: the proof a brand looks
 * for next to the numbers. A logo when there is one, the name set as a
 * wordmark when there is not, then the deal type and year in micro type. A
 * logo that fails to load falls back to the wordmark, so a dead image never
 * shows as a broken box.
 */
export function PartnerList({ partners }: { partners: PublicKitPartner[] | undefined }) {
  const [broken, setBroken] = useState<Set<string>>(() => new Set());
  if (!partners || partners.length === 0) return null;
  const markBroken = (url: string) => setBroken((prev) => new Set(prev).add(url));

  return (
    <ul className="grid grid-cols-2 sm:grid-cols-4 border-l border-t border-border">
      {partners.map((p, i) => {
        const logo = p.logo_url && !broken.has(p.logo_url) ? p.logo_url : null;
        const meta = [p.deal_type ? DEAL_TYPE_LABEL[p.deal_type] : null, p.year].filter(Boolean).join(' · ');
        const mark = logo ? (
          <img
            src={logo}
            alt={p.name}
            loading="lazy"
            className="max-h-12 max-w-[80%] object-contain"
            onError={() => markBroken(logo)}
          />
        ) : (
          <span className="text-lg font-bold tracking-tight text-center leading-tight">{p.name}</span>
        );
        return (
          <li key={`${p.name}-${i}`} className="border-r border-b border-border bg-card p-4 flex flex-col items-center gap-3 min-w-0">
            <div className="h-16 w-full flex items-center justify-center">
              {p.website_url ? (
                <a href={p.website_url} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center justify-center w-full h-full hover:opacity-80">
                  {mark}
                </a>
              ) : (
                mark
              )}
            </div>
            {logo && <span className="text-sm font-medium text-foreground truncate max-w-full">{p.name}</span>}
            {meta && <span className="t-micro text-center">{meta}</span>}
            {p.post_url && (
              <a
                href={p.post_url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="t-micro hover:text-accent transition-colors"
                style={{ color: 'var(--foreground)' }}
              >
                SEE THE POST →
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

import { useState } from 'react';
import { Eyebrow, Panel } from '../ui/tac';
import { DEAL_TYPE_LABEL, type PublicKitPartner } from '../../lib/mediaKit';

/**
 * Brands the creator has worked with: the proof a brand looks for next to the
 * numbers. A logo when there is one, the name always, then the deal type and
 * year in micro type. A logo that fails to load falls back to the name alone,
 * so a dead image never shows as a broken box.
 */
export function PartnerList({ partners }: { partners: PublicKitPartner[] | undefined }) {
  const [broken, setBroken] = useState<Set<string>>(() => new Set());
  if (!partners || partners.length === 0) return null;
  const markBroken = (url: string) => setBroken((prev) => new Set(prev).add(url));

  return (
    <Panel className="p-5">
      <Eyebrow>BRANDS WORKED WITH</Eyebrow>
      <ul className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
        {partners.map((p, i) => {
          const logo = p.logo_url && !broken.has(p.logo_url) ? p.logo_url : null;
          const meta = [p.deal_type ? DEAL_TYPE_LABEL[p.deal_type] : null, p.year].filter(Boolean).join(' · ');
          return (
            <li key={`${p.name}-${i}`} className="border border-border p-3 flex flex-col gap-2 min-w-0">
              {logo && (
                <div className="h-10 flex items-center">
                  <img
                    src={logo}
                    alt=""
                    loading="lazy"
                    className="max-h-10 max-w-full object-contain"
                    onError={() => markBroken(logo)}
                  />
                </div>
              )}
              <div className="text-sm font-medium text-foreground truncate">
                {p.website_url ? (
                  <a href={p.website_url} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-accent">
                    {p.name}
                  </a>
                ) : (
                  p.name
                )}
              </div>
              {meta && <div className="t-micro text-muted-foreground">{meta.toUpperCase()}</div>}
              {p.post_url && (
                <a
                  href={p.post_url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="t-micro text-foreground hover:text-accent transition-colors mt-auto"
                >
                  SEE THE POST →
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

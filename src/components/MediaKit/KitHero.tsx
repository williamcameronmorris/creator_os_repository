import { useState } from 'react';
import { splitName, type PublicKit } from '../../lib/mediaKit';

/**
 * The cover: an ink band, the creator's image, their name set huge with the
 * last word in the gold serif, the headline, and their tag chips. Behind it,
 * a dimmed strip of their own top posts, so a kit with no photo still opens
 * on their work rather than on an empty box.
 */
export function KitHero({ kit, slug }: { kit: PublicKit; slug: string }) {
  const k = kit.kit;
  const [broken, setBroken] = useState<Set<string>>(() => new Set());
  const backdrop = kit.top_posts.map((p) => p.thumbnail_url).filter((u) => !broken.has(u)).slice(0, 6);
  const name = splitName(k.display_name ?? slug);
  const tags = k.tags ?? [];
  const site = k.website?.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const meta = [k.location, site].filter(Boolean).join(' · ');

  return (
    <header className="relative overflow-hidden" style={{ background: 'var(--primary)', color: 'var(--primary-foreground)' }}>
      {backdrop.length > 0 && (
        <div aria-hidden="true" className="absolute inset-0 grid grid-cols-3 sm:grid-cols-6">
          {backdrop.map((u) => (
            <img
              key={u}
              src={u}
              alt=""
              className="w-full h-full object-cover grayscale opacity-30"
              onError={() => setBroken((prev) => new Set(prev).add(u))}
            />
          ))}
        </div>
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{ background: 'linear-gradient(180deg, rgba(26,24,22,0.55) 0%, rgba(26,24,22,0.92) 70%, #1A1816 100%)' }}
      />
      <div className="relative max-w-5xl mx-auto px-5 sm:px-8 pt-16 pb-12 sm:pt-28 sm:pb-16 flex flex-col sm:flex-row sm:items-end gap-6 sm:gap-10">
        {k.avatar_url && (
          <img
            src={k.avatar_url}
            alt={k.display_name ?? ''}
            className="w-28 h-28 sm:w-44 sm:h-44 object-cover shrink-0"
            style={{ border: '2px solid var(--accent)' }}
          />
        )}
        <div className="min-w-0">
          <p className="t-micro" style={{ color: 'var(--accent)' }}>MEDIA KIT</p>
          <h1 className="font-bold tracking-tight leading-[0.92] mt-3 text-5xl sm:text-7xl break-words">
            {name.lead}
            {name.last && (
              <>
                {' '}
                <span className="t-accent">{name.last}</span>
              </>
            )}
          </h1>
          {k.headline && <p className="text-base sm:text-lg mt-4 max-w-xl opacity-90">{k.headline}</p>}
          {tags.length > 0 && (
            <ul className="flex flex-wrap gap-2 mt-5">
              {tags.map((t) => (
                <li
                  key={t}
                  className="t-micro px-3 h-7 inline-flex items-center"
                  style={{ border: '1px solid rgba(247,244,238,0.45)', color: 'var(--primary-foreground)' }}
                >
                  {t}
                </li>
              ))}
            </ul>
          )}
          {meta && (
            <p className="t-micro mt-5" style={{ color: 'rgba(247,244,238,0.7)' }}>
              {meta}
            </p>
          )}
        </div>
      </div>
    </header>
  );
}

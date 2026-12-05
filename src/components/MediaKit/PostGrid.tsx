import { useState } from 'react';
import { Heart, Play } from 'lucide-react';
import { fmtCompact, type PublicKitPost } from '../../lib/mediaKit';
import { platformLabel } from './platformMeta';

/**
 * Top posts as tall cards: the thumbnail, views and likes laid over its foot,
 * then the platform and a one-line title underneath.
 *
 * Instagram and Facebook thumbnails are signed CDN URLs that expire; a post
 * outside the sync window can carry a dead one. A card whose image fails to
 * load is dropped and the next candidate takes its place, so the grid never
 * shows a black square to a brand.
 *
 * The grid mixes platforms, so two cards can show "views" that were counted by
 * two different platforms in two different ways. One line under the grid says
 * so when that is actually the case.
 */
export function PostGrid({ posts, limit }: { posts: PublicKitPost[]; limit: number }) {
  const [broken, setBroken] = useState<Set<string>>(() => new Set());
  const visible = posts.filter((p) => !broken.has(p.thumbnail_url)).slice(0, Math.max(1, limit));
  if (visible.length === 0) return null;
  const markBroken = (url: string) => setBroken((prev) => new Set(prev).add(url));
  const viewTiles = visible.filter((p) => viewsOf(p) != null);
  const mixedViews = new Set(viewTiles.map((p) => p.platform)).size > 1;

  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        {visible.map((p) => {
          const views = viewsOf(p);
          const likes = p.likes ?? (p.metric_label === 'likes' ? p.metric_value : null);
          const card = (
            <>
              <div className="relative aspect-[4/5] bg-muted border border-border overflow-hidden">
                <img
                  src={p.thumbnail_url}
                  alt=""
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  onError={() => markBroken(p.thumbnail_url)}
                />
                <div
                  className="absolute inset-x-0 bottom-0 p-2.5 flex flex-wrap gap-1.5"
                  style={{ background: 'linear-gradient(180deg, transparent, rgba(26,24,22,0.85))' }}
                >
                  {views != null && (
                    <span className="t-micro inline-flex items-center gap-1 px-2 h-6" style={{ background: 'rgba(26,24,22,0.75)', color: '#F7F4EE' }}>
                      <Play className="w-3 h-3" fill="currentColor" /> {fmtCompact(views)}
                    </span>
                  )}
                  {likes != null && likes > 0 && (
                    <span className="t-micro inline-flex items-center gap-1 px-2 h-6" style={{ background: 'rgba(26,24,22,0.75)', color: '#F7F4EE' }}>
                      <Heart className="w-3 h-3" fill="currentColor" /> {fmtCompact(likes)}
                    </span>
                  )}
                </div>
              </div>
              <p className="t-micro mt-2" style={{ color: 'var(--accent)' }}>{platformLabel(p.platform)}</p>
              {p.title && <p className="text-sm text-foreground mt-0.5 line-clamp-2">{p.title}</p>}
            </>
          );
          return p.permalink ? (
            <a key={p.thumbnail_url} href={p.permalink} target="_blank" rel="noopener noreferrer" className="block group">
              {card}
            </a>
          ) : (
            <div key={p.thumbnail_url} className="group">{card}</div>
          );
        })}
      </div>
      {mixedViews && (
        <p className="text-sm text-muted-foreground mt-4">
          Each platform counts a view its own way, so view counts are not
          comparable between platforms.
        </p>
      )}
    </div>
  );
}

/** Views from the newer field, else from the headline metric when that was views. */
function viewsOf(p: PublicKitPost): number | null {
  if (p.views != null) return p.views;
  return p.metric_label === 'views' ? p.metric_value : null;
}

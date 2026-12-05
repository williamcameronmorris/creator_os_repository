import { ArrowUpRight, AtSign } from 'lucide-react';
import { fmtCompact, fmtDate, listJoin, type PublicKit, type PublicKitPlatform } from '../../lib/mediaKit';
import { PLATFORM_ICONS, platformLabel } from './platformMeta';

/**
 * The headline number and one card per platform: the biggest thing on the
 * page after the name. A platform with no follower figure shows its median
 * views instead, labelled as such, rather than an empty card. The total only counts platforms that have a follower
 * figure, and the line under it says which, so nobody reads 153K as "across
 * all seven".
 */
export function PlatformCards({
  platforms,
  total,
  emailList,
}: {
  platforms: PublicKitPlatform[];
  total: number;
  emailList?: PublicKit['kit']['email_list'];
}) {
  if (platforms.length === 0 && !emailList) return null;
  const counted = platforms.filter((p) => p.followers != null && p.followers > 0).map((p) => platformLabel(p.platform));
  return (
    <section className="space-y-6">
      {(total > 0 || emailList) && (
        <div className="flex flex-wrap items-end gap-x-14 gap-y-8">
          {total > 0 && (
            <div>
              <p className="t-micro">TOTAL FOLLOWERS</p>
              <div className="font-bold tabular-nums tracking-tight leading-none mt-2 text-7xl sm:text-8xl" style={{ color: 'var(--foreground)' }}>
                {fmtCompact(total)}
              </div>
              {counted.length > 1 && <p className="text-sm text-muted-foreground mt-3">Across {listJoin(counted)}.</p>}
            </div>
          )}
          {emailList && (
            <div>
              <p className="t-micro">EMAIL SUBSCRIBERS</p>
              <div className="font-bold tabular-nums tracking-tight leading-none mt-2 text-7xl sm:text-8xl" style={{ color: 'var(--accent)' }}>
                {fmtCompact(emailList.subscribers)}
              </div>
              <p className="text-sm text-muted-foreground mt-3">
                Newsletter list{emailList.as_of ? `, as of ${fmtDate(emailList.as_of)}` : ''}.
              </p>
            </div>
          )}
        </div>
      )}
      <ul className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        {platforms.map((p) => {
          const Icon = PLATFORM_ICONS[p.platform] ?? AtSign;
          const label = p.platform === 'youtube' ? 'subscribers' : 'followers';
          const body = (
            <div className="h-full border border-border bg-card p-4 flex flex-col gap-3 transition-colors group-hover:border-accent">
              <div className="flex items-center justify-between">
                <Icon className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                {p.url && <ArrowUpRight className="w-4 h-4 text-muted-foreground group-hover:text-accent" />}
              </div>
              <div>
                {p.followers != null ? (
                  <>
                    <div className="text-3xl font-bold tabular-nums leading-none">{fmtCompact(p.followers)}</div>
                    <p className="text-sm text-muted-foreground mt-1">{platformLabel(p.platform)} {label}</p>
                  </>
                ) : (p.median_views ?? p.avg_views) != null ? (
                  <>
                    <div className="text-3xl font-bold tabular-nums leading-none">{fmtCompact((p.median_views ?? p.avg_views)!)}</div>
                    <p className="text-sm text-muted-foreground mt-1">{platformLabel(p.platform)} median views</p>
                  </>
                ) : (
                  <div className="text-lg font-bold leading-tight">{platformLabel(p.platform)}</div>
                )}
              </div>
              {p.handle && <p className="t-micro truncate mt-auto" style={{ textTransform: 'none' }}>@{p.handle}</p>}
            </div>
          );
          return (
            <li key={p.platform}>
              {p.url ? (
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="group block h-full">
                  {body}
                </a>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

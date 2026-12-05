import { fmtMoney, type PublicKitRate } from '../../lib/mediaKit';
import { platformLabel } from './platformMeta';

/**
 * Rates as cards, gold spent on the price and nothing else. A rate marked as
 * a bundle sits after the singles in an ink card across the full width: it
 * is the offer a brand should see last.
 */
export function RateCard({ rates }: { rates: PublicKitRate[] }) {
  if (rates.length === 0) return null;
  const singles = rates.filter((r) => !r.is_bundle);
  const bundles = rates.filter((r) => r.is_bundle);
  const meta = (r: PublicKitRate) =>
    [r.platform ? platformLabel(r.platform) : null, r.description].filter(Boolean).join(' · ');

  return (
    <div className="space-y-3">
      {singles.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {singles.map((r, i) => (
            <li key={`${r.label}-${i}`} className="border border-border bg-card p-5 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-base font-semibold text-foreground">{r.label}</div>
                {meta(r) && <div className="text-sm text-muted-foreground mt-1">{meta(r)}</div>}
              </div>
              <div className="text-2xl font-bold tabular-nums shrink-0" style={{ color: 'var(--accent)' }}>
                {fmtMoney(r.price_cents, r.currency, r.price_prefix)}
              </div>
            </li>
          ))}
        </ul>
      )}
      {bundles.map((r, i) => (
        <div
          key={`bundle-${r.label}-${i}`}
          className="p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
          style={{ background: 'var(--primary)', color: 'var(--primary-foreground)' }}
        >
          <div className="min-w-0">
            <p className="t-micro" style={{ color: 'var(--accent)' }}>BUNDLE</p>
            <div className="text-xl font-bold mt-2">{r.label}</div>
            {meta(r) && <div className="text-sm mt-1 opacity-80">{meta(r)}</div>}
          </div>
          <div className="text-4xl font-bold tabular-nums shrink-0" style={{ color: 'var(--accent)' }}>
            {fmtMoney(r.price_cents, r.currency, r.price_prefix)}
          </div>
        </div>
      ))}
    </div>
  );
}

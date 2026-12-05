import type { ReactNode } from 'react';

/**
 * A numbered section of the public kit: gold micro index, then a heavy sans
 * heading whose last word is the gold serif italic. Numbers are passed in so
 * a skipped section never leaves a gap in the count.
 */
export function KitSection({
  index,
  title,
  accent,
  aside,
  children,
}: {
  index: number;
  title: string;
  accent: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-5">
      <div className="flex items-end justify-between gap-4 border-b border-border pb-3">
        <div>
          <p className="t-micro" style={{ color: 'var(--accent)' }}>{String(index).padStart(2, '0')}</p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-none mt-2">
            {title} <span className="t-accent">{accent}</span>
          </h2>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

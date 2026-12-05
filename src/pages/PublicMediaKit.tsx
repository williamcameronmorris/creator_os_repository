import { useEffect, useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { Eyebrow, Takeaway } from '../components/ui/tac';
import { StatGrid } from '../components/MediaKit/StatGrid';
import { RateCard } from '../components/MediaKit/RateCard';
import { PartnerList } from '../components/MediaKit/PartnerList';
import { PostGrid } from '../components/MediaKit/PostGrid';
import { ContactForm } from '../components/MediaKit/ContactForm';
import { KitHero } from '../components/MediaKit/KitHero';
import { KitSection } from '../components/MediaKit/KitSection';
import { PlatformCards } from '../components/MediaKit/PlatformCards';
import { fetchPublicKit, fmtDate, type PublicKit } from '../lib/mediaKit';

/**
 * /kit/:slug — the public media kit.
 *
 * No <Layout>, no bottom nav, no auth or brand context: a brand opens this
 * from a DM with nothing but the link. Always cream, whatever theme the
 * viewer's own session uses, because this is the product layer of the brand
 * system, not the app's dark room. The cover and the contact band are ink.
 *
 * Every section is optional and only appears when the creator chose to show
 * it and there is something in it; numbering follows what is actually shown.
 */
export function PublicMediaKit() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [kit, setKit] = useState<PublicKit | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = document.documentElement;
    const hadDark = el.classList.contains('dark');
    el.classList.remove('dark');
    return () => {
      if (hadDark) el.classList.add('dark');
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setKit(undefined);
    setError(null);
    fetchPublicKit(slug)
      .then((k) => {
        if (cancelled) return;
        setKit(k);
        if (k?.kit.display_name) document.title = `${k.kit.display_name} · Media kit`;
      })
      .catch((err) => {
        if (!cancelled) setError((err as Error).message);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const plain = (children: ReactNode) => (
    <main className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">{children}</div>
    </main>
  );

  if (error) {
    return plain(<p className="t-micro text-muted-foreground">{error.toUpperCase()}</p>);
  }
  if (kit === undefined) {
    return plain(<p className="t-micro text-muted-foreground">LOADING…</p>);
  }
  if (kit === null) {
    return plain(
      <div className="space-y-3">
        <Eyebrow>MEDIA KIT</Eyebrow>
        <h1 className="text-2xl font-bold tracking-tight">This media kit isn’t published.</h1>
        <p className="text-sm text-muted-foreground">Check the link, or ask the creator for a fresh one.</p>
      </div>,
    );
  }

  const k = kit.kit;
  const partners = kit.partners ?? [];
  const hasStats = kit.platforms.length > 0;
  const hasPosts = kit.top_posts.length > 0;
  const hasRates = kit.rates.length > 0;
  let n = 0;
  const next = () => ++n;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <KitHero kit={kit} slug={slug} />

      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-16 sm:space-y-20">
        <PlatformCards platforms={kit.platforms} total={kit.totals.followers} emailList={k.email_list} />

        {k.bio && (
          <KitSection index={next()} title="About" accent="me">
            <p className="text-base sm:text-lg leading-relaxed max-w-prose">{k.bio}</p>
          </KitSection>
        )}

        {partners.length > 0 && (
          <KitSection index={next()} title="Brands" accent="worked with">
            <PartnerList partners={partners} />
          </KitSection>
        )}

        {hasStats && (
          <KitSection index={next()} title="The" accent="numbers">
            <StatGrid platforms={kit.platforms} />
            {kit.stats_stale && kit.stats_as_of && (
              <Takeaway>Numbers on this page were last updated {fmtDate(kit.stats_as_of)}.</Takeaway>
            )}
          </KitSection>
        )}

        {hasPosts && (
          <KitSection index={next()} title="Top" accent="posts">
            <PostGrid posts={kit.top_posts} limit={kit.top_posts_limit} />
          </KitSection>
        )}

        {hasRates && (
          <KitSection index={next()} title="Rate" accent="card">
            <RateCard rates={kit.rates} />
          </KitSection>
        )}
      </div>

      <section style={{ background: 'var(--primary)', color: 'var(--primary-foreground)' }}>
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-14 sm:py-20 grid gap-8 sm:grid-cols-[1fr_1.2fr] sm:items-start">
          <div>
            <p className="t-micro" style={{ color: 'var(--accent)' }}>{String(next()).padStart(2, '0')}</p>
            <h2 className="text-4xl sm:text-5xl font-bold tracking-tight leading-none mt-2">
              Let’s <span className="t-accent">work together</span>
            </h2>
            <p className="text-sm mt-4 max-w-sm" style={{ color: 'rgba(247,244,238,0.75)' }}>
              {k.contact.mode === 'form'
                ? `Tell ${k.display_name?.split(' ')[0] ?? 'them'} about the brand and the idea. Messages go straight to their inbox.`
                : 'For partnerships, collabs and sponsorships.'}
            </p>
          </div>
          <div className="text-foreground">
            <ContactForm slug={slug} kit={k} />
          </div>
        </div>
      </section>

      <footer className="max-w-5xl mx-auto px-5 sm:px-8 py-6 flex items-center justify-between gap-4">
        <p className="t-micro text-muted-foreground">MADE WITH CLIOPATRA</p>
        {kit.is_owner && <p className="t-micro text-muted-foreground">YOUR OWN VISITS ARE NOT COUNTED</p>}
      </footer>
    </main>
  );
}

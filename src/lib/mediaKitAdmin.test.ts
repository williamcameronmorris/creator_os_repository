import { describe, it, expect } from 'vitest';
import {
  slugFromName, normalizeConfigs, dollarsToCents, centsToDollars, friendlyKitError, SLUG_RE, KIT_PLATFORMS,
  normalizeLink, cleanPartners, parseTags, DEAL_TYPES, type MediaKitPartnerRow,
} from './mediaKitAdmin';

describe('media kit admin helpers', () => {
  it('derives a valid slug from any brand name', () => {
    expect(slugFromName('Gibsunday')).toBe('gibsunday');
    expect(slugFromName('Hey Cam!')).toBe('hey-cam');
    expect(slugFromName('  --Sundays Creative Co.--  ')).toBe('sundays-creative-co');
    expect(slugFromName('AB')).toBe('ab-kit');
    for (const n of ['Gibsunday', 'Hey Cam!', 'x', 'A very long brand name that goes on and on forever']) {
      expect(SLUG_RE.test(slugFromName(n))).toBe(true);
    }
  });

  it('keeps stored platform order, adds connected ones visible, hides the rest', () => {
    const stored = [
      { platform: 'youtube', visible: true, show_growth: false, followers_override: 1200 },
      { platform: 'instagram', visible: false },
    ];
    const out = normalizeConfigs(stored, ['instagram', 'tiktok']);
    expect(out.map((c) => c.platform).slice(0, 3)).toEqual(['youtube', 'instagram', 'tiktok']);
    expect(out[0].followers_override).toBe(1200);
    expect(out[0].show_growth).toBe(false);
    expect(out[1].visible).toBe(false);
    expect(out[2].visible).toBe(true);
    expect(out.find((c) => c.platform === 'threads')?.visible).toBe(false);
    expect(out).toHaveLength(KIT_PLATFORMS.length);
  });

  it('tolerates garbage in the stored JSON', () => {
    expect(normalizeConfigs(null, [])).toHaveLength(KIT_PLATFORMS.length);
    expect(normalizeConfigs([{ nope: 1 }, 'x', { platform: 'instagram', followers_override: 'abc' }], [])[0]).toMatchObject({
      platform: 'instagram',
      followers_override: null,
      posts_override: null,
    });
    expect(normalizeConfigs([{ platform: 'tiktok', posts_override: 312 }], [])[0].posts_override).toBe(312);
  });

  it('keeps money in integer cents', () => {
    expect(dollarsToCents('500')).toBe(50000);
    expect(dollarsToCents('$1,250.50')).toBe(125050);
    expect(dollarsToCents('')).toBeNull();
    expect(dollarsToCents('-5')).toBe(500);
    expect(centsToDollars(50000)).toBe('500');
    expect(centsToDollars(125050)).toBe('1250.50');
    expect(centsToDollars(null)).toBe('');
  });

  it('turns database errors into one actionable sentence', () => {
    expect(friendlyKitError({ code: '23505', message: 'duplicate key value violates unique constraint "media_kits_slug_key"' }))
      .toMatch(/already taken/);
    expect(friendlyKitError({ code: '23505', message: 'violates unique constraint "media_kits_one_per_brand"' }))
      .toMatch(/already has a media kit/);
    expect(friendlyKitError({ code: '23514', message: 'check' })).toMatch(/3 to 32/);
    expect(friendlyKitError(null)).toBe('Something went wrong.');
  });
});

describe('media kit partners', () => {
  const partner = (over: Partial<MediaKitPartnerRow> = {}): MediaKitPartnerRow => ({
    name: 'Fender',
    logo_url: null,
    website_url: null,
    deal_type: null,
    year: null,
    post_url: null,
    sort_order: 0,
    is_visible: true,
    ...over,
  });

  it('turns what a creator types into a link a brand can open', () => {
    expect(normalizeLink('fender.com')).toBe('https://fender.com/');
    expect(normalizeLink('  https://www.instagram.com/p/abc/ ')).toBe('https://www.instagram.com/p/abc/');
    expect(normalizeLink('http://example.com/x')).toBe('http://example.com/x');
    expect(normalizeLink('')).toBeNull();
    expect(normalizeLink(null)).toBeNull();
    expect(normalizeLink('javascript:alert(1)')).toBeNull();
    expect(normalizeLink('mailto:a@b.com')).toBeNull();
    expect(normalizeLink('not a link')).toBeNull();
  });

  it('cleans the list in its current order and drops blank names', () => {
    const out = cleanPartners([
      partner({ id: 'a', name: ' Fender ', website_url: 'fender.com', deal_type: 'sponsorship', year: 2026, sort_order: 5 }),
      partner({ name: '   ' }),
      partner({ name: 'Veritas Guitars', post_url: 'instagram.com/p/xyz', is_visible: false, sort_order: 0 }),
    ]);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ id: 'a', name: 'Fender', website_url: 'https://fender.com/', deal_type: 'sponsorship', year: 2026, sort_order: 0 });
    expect(out[1]).toMatchObject({ name: 'Veritas Guitars', post_url: 'https://instagram.com/p/xyz', is_visible: false, sort_order: 1 });
    expect(out[1]).not.toHaveProperty('id');
  });

  it('refuses to save a link that cannot be opened instead of quietly dropping it', () => {
    expect(() => cleanPartners([partner({ website_url: 'javascript:alert(1)' })])).toThrow(/website for Fender/);
    expect(() => cleanPartners([partner({ post_url: 'nope' })])).toThrow(/post link for Fender/);
  });

  it('only keeps uploaded logos that are web links, and only known deal types', () => {
    const [p] = cleanPartners([
      partner({ logo_url: 'data:image/png;base64,AAAA', deal_type: 'bribe' as MediaKitPartnerRow['deal_type'], year: 1990 }),
    ]);
    expect(p.logo_url).toBeNull();
    expect(p.deal_type).toBeNull();
    expect(p.year).toBeNull();
    expect(DEAL_TYPES).toEqual(['ugc', 'sponsorship', 'affiliate', 'gifted']);
  });
});

describe('media kit tags', () => {
  it('reads comma-separated tags the way the page will show them', () => {
    expect(parseTags('Guitar gear, tone demos ,, Guitar Gear')).toEqual(['Guitar gear', 'tone demos']);
    expect(parseTags('')).toEqual([]);
    expect(parseTags('a,b,c,d,e,f,g,h')).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(parseTags('x'.repeat(40))[0]).toHaveLength(24);
  });
});

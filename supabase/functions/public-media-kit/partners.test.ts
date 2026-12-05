// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { MAX_PARTNERS, safeHttpUrl, toPublicPartners, type PartnerRow } from './partners.ts';

const row = (over: Partial<PartnerRow> = {}): PartnerRow => ({
  name: 'Fender',
  logo_url: null,
  website_url: null,
  deal_type: null,
  year: null,
  post_url: null,
  ...over,
});

describe('safeHttpUrl', () => {
  it('keeps http and https links', () => {
    expect(safeHttpUrl('https://fender.com')).toBe('https://fender.com/');
    expect(safeHttpUrl(' http://example.com/a?b=1 ')).toBe('http://example.com/a?b=1');
  });

  it('refuses anything a browser would run or that is not a link', () => {
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('JavaScript:alert(1)')).toBeNull();
    expect(safeHttpUrl('data:text/html,hi')).toBeNull();
    expect(safeHttpUrl('fender.com')).toBeNull();
    expect(safeHttpUrl('')).toBeNull();
    expect(safeHttpUrl(null)).toBeNull();
    expect(safeHttpUrl(42)).toBeNull();
  });
});

describe('toPublicPartners', () => {
  it('whitelists the fields and keeps the order it was given', () => {
    const out = toPublicPartners([
      row({ name: ' Fender ', deal_type: 'sponsorship', year: 2026, post_url: 'https://instagram.com/p/abc' }),
      row({ name: 'Iconic Guitars', deal_type: 'gifted' }),
    ]);
    expect(out).toEqual([
      { name: 'Fender', logo_url: null, website_url: null, deal_type: 'sponsorship', year: 2026, post_url: 'https://instagram.com/p/abc' },
      { name: 'Iconic Guitars', logo_url: null, website_url: null, deal_type: 'gifted', year: null, post_url: null },
    ]);
    expect(Object.keys(out[0]).sort()).toEqual(['deal_type', 'logo_url', 'name', 'post_url', 'website_url', 'year']);
  });

  it('drops nameless rows and nulls out bad values instead of failing the page', () => {
    const out = toPublicPartners([
      row({ name: '   ' }),
      row({ name: null }),
      row({ name: 'Veritas', deal_type: 'bribe', year: 1999, website_url: 'javascript:alert(1)', logo_url: 'nope' }),
    ]);
    expect(out).toEqual([
      { name: 'Veritas', logo_url: null, website_url: null, deal_type: null, year: null, post_url: null },
    ]);
  });

  it('caps the list', () => {
    const many = Array.from({ length: MAX_PARTNERS + 5 }, (_, i) => row({ name: `Brand ${i}` }));
    expect(toPublicPartners(many)).toHaveLength(MAX_PARTNERS);
  });
});

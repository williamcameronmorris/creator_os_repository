import { describe, it, expect } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { PartnerList } from './PartnerList';
import type { PublicKitPartner } from '../../lib/mediaKit';

const partner = (over: Partial<PublicKitPartner> = {}): PublicKitPartner => ({
  name: 'Fender',
  logo_url: null,
  website_url: null,
  deal_type: null,
  year: null,
  post_url: null,
  ...over,
});

describe('PartnerList', () => {
  it('renders nothing when there are no partners, or the function did not send any', () => {
    expect(render(<PartnerList partners={[]} />).container.innerHTML).toBe('');
    expect(render(<PartnerList partners={undefined} />).container.innerHTML).toBe('');
  });

  it('shows each brand with its deal type and year, in order', () => {
    const { container } = render(
      <PartnerList
        partners={[
          partner({ name: 'Fender', deal_type: 'sponsorship', year: 2026 }),
          partner({ name: 'Iconic Guitars', deal_type: 'ugc' }),
          partner({ name: 'Veritas Guitars' }),
        ]}
      />,
    );
    const items = Array.from(container.querySelectorAll('li')).map((li) => li.textContent);
    expect(items).toHaveLength(3);
    expect(items[0]).toContain('Fender');
    expect(items[0]).toContain('Sponsorship · 2026');
    expect(items[1]).toContain('UGC');
    expect(items[2]).toBe('Veritas Guitars');
  });

  it('links the name to the brand and offers the post', () => {
    const { container } = render(
      <PartnerList partners={[partner({ website_url: 'https://fender.com/', post_url: 'https://instagram.com/p/abc' })]} />,
    );
    const hrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(['https://fender.com/', 'https://instagram.com/p/abc']);
    for (const a of Array.from(container.querySelectorAll('a'))) {
      expect(a.getAttribute('rel')).toContain('noopener');
      expect(a.getAttribute('target')).toBe('_blank');
    }
  });

  it('drops a logo that fails to load but keeps the brand', () => {
    const { container } = render(<PartnerList partners={[partner({ logo_url: 'https://cdn.example/fender.png' })]} />);
    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    fireEvent.error(img!);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('Fender');
  });
});

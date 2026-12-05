import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { RateCard } from './RateCard';
import type { PublicKitRate } from '../../lib/mediaKit';

const rate = (over: Partial<PublicKitRate> = {}): PublicKitRate => ({
  label: 'Instagram Reel',
  description: null,
  price_cents: 120000,
  price_prefix: null,
  currency: 'USD',
  platform: 'instagram',
  ...over,
});

describe('RateCard', () => {
  it('renders nothing without rates', () => {
    expect(render(<RateCard rates={[]} />).container.innerHTML).toBe('');
  });

  it('puts bundles after the singles, marked as a bundle', () => {
    const { container } = render(
      <RateCard
        rates={[
          rate({ label: 'All three', is_bundle: true, platform: null, price_cents: 350000 }),
          rate({ label: 'Instagram Reel' }),
          rate({ label: 'YouTube Short', platform: 'youtube', price_cents: null }),
        ]}
      />,
    );
    const text = container.textContent ?? '';
    expect(text.indexOf('Instagram Reel')).toBeLessThan(text.indexOf('All three'));
    expect(text.indexOf('YouTube Short')).toBeLessThan(text.indexOf('BUNDLE'));
    expect(text).toContain('$3,500');
    expect(text).toContain('Inquire');
  });

  it('treats rates from an older function (no is_bundle) as singles', () => {
    const { container } = render(<RateCard rates={[rate()]} />);
    expect(container.textContent).not.toContain('BUNDLE');
  });
});

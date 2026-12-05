import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { PlatformCards } from './PlatformCards';
import type { PublicKitPlatform } from '../../lib/mediaKit';

const platform = (over: Partial<PublicKitPlatform> = {}): PublicKitPlatform => ({
  platform: 'instagram',
  handle: 'gibsunday',
  url: 'https://instagram.com/gibsunday',
  followers: 143000,
  followers_source: 'synced',
  followers_as_of: null,
  growth_30d_pct: null,
  engagement_rate: null,
  total_posts: null,
  median_views: null,
  as_of: null,
  ...over,
});

describe('PlatformCards', () => {
  it('shows the total and says which platforms it counts', () => {
    const { container } = render(
      <PlatformCards
        total={153800}
        platforms={[
          platform(),
          platform({ platform: 'youtube', followers: 108, url: null }),
          platform({ platform: 'tiktok', followers: null }),
          platform({ platform: 'facebook', followers: 10700 }),
        ]}
      />,
    );
    const text = container.textContent ?? '';
    expect(text).toContain('154K');
    expect(text).toContain('Across Instagram, YouTube, and Facebook.');
    expect(text).toContain('YouTube subscribers');
    expect(container.querySelectorAll('li')).toHaveLength(4);
    expect(container.querySelectorAll('a')).toHaveLength(3);
  });

  it('leaves the total out when no platform has a follower count', () => {
    const { container } = render(<PlatformCards total={0} platforms={[platform({ followers: null })]} />);
    expect(container.textContent).not.toContain('TOTAL FOLLOWERS');
  });

  it('renders nothing with no platforms', () => {
    expect(render(<PlatformCards total={0} platforms={[]} />).container.innerHTML).toBe('');
  });
});

describe('PlatformCards fallback', () => {
  it('shows median views, labelled, for a platform with no follower figure', () => {
    const { container } = render(
      <PlatformCards total={0} platforms={[platform({ platform: 'tiktok', followers: null, median_views: 613 })]} />,
    );
    expect(container.textContent).toContain('613');
    expect(container.textContent).toContain('TikTok median views');
  });
});

describe('PlatformCards email list', () => {
  it('shows the email list beside the total, dated', () => {
    const { container } = render(
      <PlatformCards total={142565} platforms={[platform()]} emailList={{ subscribers: 20000, as_of: '2026-12-05T20:00:00Z' }} />,
    );
    const text = container.textContent ?? '';
    expect(text).toContain('EMAIL SUBSCRIBERS');
    expect(text).toContain('20K');
    expect(text).toContain('as of Dec 5, 2026');
  });

  it('leaves it out when there is none', () => {
    const { container } = render(<PlatformCards total={142565} platforms={[platform()]} emailList={null} />);
    expect(container.textContent).not.toContain('EMAIL SUBSCRIBERS');
  });
});

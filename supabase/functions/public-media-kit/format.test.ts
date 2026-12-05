// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { cleanTags, postTitle, MAX_TAGS } from './format.ts';

describe('cleanTags', () => {
  it('trims, de-duplicates and caps', () => {
    expect(cleanTags([' Guitar gear ', 'guitar GEAR', '', 'Tone  demos', 42, null])).toEqual(['Guitar gear', 'Tone demos']);
    expect(cleanTags(Array.from({ length: 10 }, (_, i) => `t${i}`))).toHaveLength(MAX_TAGS);
    expect(cleanTags('nope')).toEqual([]);
    expect(cleanTags(['x'.repeat(40)])[0]).toHaveLength(24);
  });
});

describe('postTitle', () => {
  it('prefers the title, then the first caption line', () => {
    expect(postTitle('Zakk Wylde audition tapes', 'caption')).toBe('Zakk Wylde audition tapes');
    expect(postTitle(null, '\n\nNew PRS day 🎸\nmore text')).toBe('New PRS day 🎸');
    expect(postTitle('', 'Tone check')).toBe('Tone check');
  });

  it('drops links and trailing hashtags, and nulls an empty result', () => {
    expect(postTitle(null, 'Les Paul goodness https://example.com #gibson #lespaul')).toBe('Les Paul goodness');
    expect(postTitle(null, '#gibson #guitar')).toBeNull();
    expect(postTitle(null, null)).toBeNull();
  });

  it('shortens long titles', () => {
    const t = postTitle(null, 'a'.repeat(200))!;
    expect(t.length).toBe(90);
    expect(t.endsWith('…')).toBe(true);
  });
});

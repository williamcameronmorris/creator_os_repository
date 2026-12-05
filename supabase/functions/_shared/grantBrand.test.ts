// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { brandForGrant } from './grantBrand.ts';

const brands = [
  { id: 'gib', is_default: true },
  { id: 'hey', is_default: false },
];
const accounts = [
  { brand_id: 'gib', platform: 'youtube', username: 'Gibsunday' },
  { brand_id: 'hey', platform: 'youtube', username: 'Cam Morris' },
  { brand_id: 'gib', platform: 'instagram', username: 'gibsunday' },
];

describe('brandForGrant', () => {
  it('credits the grant to the brand whose mapped account has the same name', () => {
    expect(brandForGrant(brands, accounts, 'youtube', ['Cam Morris'])).toBe('hey');
    expect(brandForGrant(brands, accounts, 'youtube', ['gibsunday'])).toBe('gib');
    expect(brandForGrant(brands, accounts, 'instagram', ['@GibSunday'])).toBe('gib');
  });

  it('falls back to the default brand only when no brand maps the platform', () => {
    expect(brandForGrant(brands, accounts, 'facebook', ['Anything'])).toBe('gib');
  });

  it('credits nobody when brands map the platform but none matches', () => {
    expect(brandForGrant(brands, accounts, 'youtube', ['Someone Else'])).toBeNull();
    expect(brandForGrant(brands, accounts, 'youtube', [null, ''])).toBeNull();
  });

  it('ignores accounts on brands the user does not own', () => {
    expect(brandForGrant(brands, [{ brand_id: 'other', platform: 'youtube', username: 'Cam Morris' }], 'youtube', ['Cam Morris'])).toBe('gib');
  });
});

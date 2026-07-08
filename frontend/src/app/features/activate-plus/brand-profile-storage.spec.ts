import { describe, expect, it } from 'vitest';
import {
  BRAND_PROFILE_STORAGE_KEY,
  clearStoredBrandProfile,
  readBrandProfile,
  writeBrandProfile,
} from './brand-profile-storage';
import { BrandProfile } from '../../core/models/brand-profile.models';

/** Minimal in-memory Storage stand-in for the pure persistence functions. */
function mockStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => map.delete(k),
    setItem: (k: string, v: string) => void map.set(k, v),
  } as Storage;
}

const PROFILE: BrandProfile = {
  brandName: 'Acme',
  colors: { primary: '#0055AA', secondary: '#C8A24B', accents: ['#112233'] },
  typography: { primaryFont: 'Inter', styleDescription: 'clean geometric sans-serif' },
  toneOfVoice: ['warm', 'confident'],
  imageryStyle: 'candid, natural light',
  avoid: ['no busy backgrounds'],
};

describe('brand-profile-storage', () => {
  it('persists and rehydrates a profile', () => {
    const storage = mockStorage();

    writeBrandProfile(storage, PROFILE);
    const rehydrated = readBrandProfile(storage);

    expect(rehydrated).toEqual(PROFILE);
    expect(storage.getItem(BRAND_PROFILE_STORAGE_KEY)).not.toBeNull();
  });

  it('returns null when nothing is stored', () => {
    expect(readBrandProfile(mockStorage())).toBeNull();
  });

  it('returns null for a stored value without a primary colour', () => {
    const storage = mockStorage();
    storage.setItem(BRAND_PROFILE_STORAGE_KEY, JSON.stringify({ colors: { primary: '' } }));

    expect(readBrandProfile(storage)).toBeNull();
  });

  it('returns null for corrupt JSON', () => {
    const storage = mockStorage();
    storage.setItem(BRAND_PROFILE_STORAGE_KEY, '{ not json');

    expect(readBrandProfile(storage)).toBeNull();
  });

  it('clears the stored profile', () => {
    const storage = mockStorage();
    writeBrandProfile(storage, PROFILE);

    clearStoredBrandProfile(storage);

    expect(readBrandProfile(storage)).toBeNull();
  });
});

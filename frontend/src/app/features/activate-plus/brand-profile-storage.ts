/**
 * Pure localStorage persistence for the Activate+ brand profile. Takes a Storage
 * instance so it can be unit-tested with a mock (no Angular, no globals).
 */
import { BrandProfile } from '../../core/models/brand-profile.models';

export const BRAND_PROFILE_STORAGE_KEY = 'activate-plus.brand-profile';

/** Read + parse the stored brand profile, or null when absent/corrupt. */
export function readBrandProfile(storage: Storage): BrandProfile | null {
  try {
    const raw = storage.getItem(BRAND_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BrandProfile;
    // Minimal shape guard — a stored value without a primary colour is unusable.
    return parsed?.colors?.primary ? parsed : null;
  } catch {
    return null;
  }
}

/** Persist the brand profile. */
export function writeBrandProfile(storage: Storage, profile: BrandProfile): void {
  try {
    storage.setItem(BRAND_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota/serialization failures — persistence is best-effort.
  }
}

/** Remove the stored brand profile. */
export function clearStoredBrandProfile(storage: Storage): void {
  try {
    storage.removeItem(BRAND_PROFILE_STORAGE_KEY);
  } catch {
    // Ignore.
  }
}

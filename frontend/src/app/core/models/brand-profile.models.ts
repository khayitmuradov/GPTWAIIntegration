/**
 * Brand Profile — a machine-usable summary of a company's brand guidelines, extracted
 * from an uploaded PDF (or entered manually) and used to steer Activate+ generation.
 *
 * Mirrors the backend record GPTW.Plus.Api.Models.BrandProfile. Property names are
 * camelCase to match ASP.NET Core's web JSON defaults. Fully optional: when no profile
 * is set, generation behaves exactly as before.
 */

/** Brand colours. `primary` is required (`#RRGGBB`); the rest are optional. */
export interface BrandColors {
  primary: string;
  secondary: string | null;
  accents: string[];
}

/** Typographic identity, described in words an image model can act on. */
export interface BrandTypography {
  primaryFont: string | null;
  /** e.g. "clean geometric sans-serif, generous spacing". */
  styleDescription: string;
}

/** The extracted/edited brand profile. */
export interface BrandProfile {
  brandName: string | null;
  colors: BrandColors;
  typography: BrandTypography;
  /** 3-6 adjectives, e.g. ["warm","confident","human"]. */
  toneOfVoice: string[];
  /** 1-2 sentences of photography/illustration rules. */
  imageryStyle: string;
  /** 0-6 short "don't" rules from the guidelines. */
  avoid: string[];
}

/** A blank profile for the manual-entry path (primary colour still required to confirm). */
export function emptyBrandProfile(): BrandProfile {
  return {
    brandName: null,
    colors: { primary: '', secondary: null, accents: [] },
    typography: { primaryFont: null, styleDescription: '' },
    toneOfVoice: [],
    imageryStyle: '',
    avoid: [],
  };
}

/** True when a string is a valid #RRGGBB hex colour. */
export function isHexColor(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value.trim());
}

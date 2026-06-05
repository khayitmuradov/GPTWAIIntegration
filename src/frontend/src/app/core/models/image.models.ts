/**
 * Image generation domain models — mirror the backend records in
 * `backend/Models/*`.
 */

/** Providers supported by the backend (`ImageProvider` enum). */
export type ImageProvider = 'OpenAI' | 'NanoBanana';

/** Numeric value of the backend `ImageProvider` enum (OpenAI = 1, NanoBanana = 2). */
export type ProviderWireId = 1 | 2;

/** Request body for POST /api/images/generate. `provider` is serialized via PROVIDER_CONFIG. */
export interface GenerateImageRequest {
  provider: ImageProvider | ProviderWireId;
  prompt: string;
  size?: string;
  quality?: string;
  model?: string;
}

/** Shared response shape returned by generate & each compare result. */
export interface GenerateImageResponse {
  imageId: string;
  provider: string;
  model: string;
  prompt: string;
  fileName: string;
  publicUrl: string;
  /** Set when this provider failed in a compare (the other may still succeed). */
  error?: string | null;
}

/** Request body for POST /api/images/compare. */
export interface CompareImagesRequest {
  prompt: string;
  size?: string;
  quality?: string;
}

/** Response from POST /api/images/compare. */
export interface CompareImagesResponse {
  results: GenerateImageResponse[];
}

/** Response from POST /api/images/edit (image-to-image editing). */
export interface EditImageResponse {
  imageId: string;
  provider: string;
  model: string;
  prompt: string;
  originalFileName: string;
  originalImageUrl: string;
  generatedFileName: string;
  publicUrl: string;
  generationTimeMs: number;
  error?: string | null;
}

/** Response from POST /api/images/edit/compare. */
export interface CompareEditResponse {
  results: EditImageResponse[];
}

/** Option descriptor used by the quality control. */
export interface SelectOption<T = string> {
  value: T;
  label: string;
  hint?: string;
}

/**
 * A named social/size preset. `value` is the actual gpt-image-2 size sent to the
 * API (only 1024x1024 / 1536x1024 / 1024x1536 are supported), while `hint` shows
 * the platform's real target dimensions and the glyph reflects that true aspect.
 */
export interface SizePreset {
  id: string;
  label: string;
  value: string;
  hint: string;
  glyphW: number;
  glyphH: number;
}

/** Round to the nearest multiple of 16 — image generators reject other sizes. */
function round16(n: number): number {
  return Math.max(16, Math.round(n / 16) * 16);
}

/** Compute a small aspect-correct glyph (max 24px on the long edge). */
function glyph(w: number, h: number): { glyphW: number; glyphH: number } {
  const max = 24;
  const min = 7;
  const r = w / h;
  return r >= 1
    ? { glyphW: max, glyphH: Math.max(min, Math.round(max / r)) }
    : { glyphW: Math.max(min, Math.round(max * r)), glyphH: max };
}

/** Build a preset whose generated size is snapped to a multiple of 16. */
function preset(id: string, label: string, w: number, h: number): SizePreset {
  const width = round16(w);
  const height = round16(h);
  return {
    id,
    label,
    value: `${width}x${height}`,
    hint: `${width} × ${height}`,
    ...glyph(width, height),
  };
}

// Every value is a multiple of 16 on both axes. Long edge capped at 1536.
export const SIZE_PRESETS: SizePreset[] = [
  // Generic ratios (the gpt-image base sizes)
  preset('square', 'Square', 1024, 1024),
  preset('landscape', 'Landscape', 1536, 1024),
  preset('story', 'Story', 1024, 1536),
  // Social presets (real aspect ratios, snapped to ÷16)
  preset('ig-post', 'Instagram Post', 1024, 1024),
  preset('fb-cover', 'Facebook Cover', 1536, 576),
  preset('li-banner', 'LinkedIn Banner', 1536, 384),
  preset('yt-banner', 'YouTube Banner', 1536, 864),
  preset('x-header', 'X Header', 1536, 512),
  preset('pin', 'Pinterest Pin', 1024, 1536),
];

export const QUALITY_OPTIONS: SelectOption[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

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
}

/** Response from POST /api/images/edit/compare. */
export interface CompareEditResponse {
  results: EditImageResponse[];
}

/** Option descriptor used by the size/quality dropdowns. */
export interface SelectOption<T = string> {
  value: T;
  label: string;
  hint?: string;
}

export const SIZE_OPTIONS: SelectOption[] = [
  { value: '1024x1024', label: 'Square · 1024 × 1024' },
  { value: '1536x1024', label: 'Landscape · 1536 × 1024' },
  { value: '1024x1536', label: 'Portrait · 1024 × 1536' },
];

export const QUALITY_OPTIONS: SelectOption[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

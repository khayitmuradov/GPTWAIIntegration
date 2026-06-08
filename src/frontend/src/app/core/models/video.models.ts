/**
 * Video generation domain models — mirror the backend records in `backend/Models/*`
 * and follow the same shape conventions as image.models.ts.
 */

/** Providers supported by the backend (`VideoProvider` enum). */
export type VideoProvider = 'OpenAI' | 'NanoBanana';

/** Request body for POST /api/videos/generate. `size` is an exact pixel resolution. */
export interface GenerateVideoRequest {
  provider: VideoProvider;
  prompt: string;
  model: string;
  size: string;
  quality: string;
  durationSeconds: number;
}

/** Unified result returned by generate & each compare entry (mirrors backend VideoResult). */
export interface VideoResult {
  id: string;
  provider: string;
  model: string;
  prompt: string;
  fileName: string;
  publicUrl: string;
  durationSeconds: number;
  size?: string | null;
  aspectRatio?: string | null;
  generationTimeMs: number;
  estimatedCost: number;
  status: string;
  createdAt: string;
  /** Set when this provider failed in a compare (the other may still succeed). */
  error?: string | null;
}

/** Request body for POST /api/videos/compare. */
export interface CompareVideoRequest {
  prompt: string;
  size?: string;
  quality?: string;
  durationSeconds: number;
}

/** A named video size preset (pixel resolution + aspect glyph), mirroring image SIZE_PRESETS. */
export interface VideoSizePreset {
  id: string;
  label: string;
  value: string;
  hint: string;
  glyphW: number;
  glyphH: number;
}

function vGlyph(w: number, h: number): { glyphW: number; glyphH: number } {
  const max = 24;
  const min = 7;
  const r = w / h;
  return r >= 1
    ? { glyphW: max, glyphH: Math.max(min, Math.round(max / r)) }
    : { glyphW: Math.max(min, Math.round(max * r)), glyphH: max };
}

function vPreset(id: string, label: string, w: number, h: number): VideoSizePreset {
  return { id, label, value: `${w}x${h}`, hint: `${w} × ${h}`, ...vGlyph(w, h) };
}

/** Sora's supported resolutions. 720p runs on sora-2; 1080p auto-uses sora-2-pro. */
export const VIDEO_SIZE_PRESETS: VideoSizePreset[] = [
  vPreset('land-720', 'Landscape 720p', 1280, 720),
  vPreset('port-720', 'Portrait 720p', 720, 1280),
  vPreset('land-1080', 'Landscape 1080p', 1920, 1080),
  vPreset('port-1080', 'Portrait 1080p', 1080, 1920),
];

/** Response from POST /api/videos/compare. */
export interface CompareVideosResponse {
  results: VideoResult[];
}

/** Response from POST /api/videos/edit (single provider). */
export interface EditVideoResponse {
  videoId: string;
  provider: string;
  prompt: string;
  model: string;
  sourceFileName: string;
  publicUrl: string;
  fileName: string;
  size?: string | null;
  requestedAspectRatio?: string | null;
  detectedAspectRatio?: string | null;
  aspectRatio?: string | null;
  quality?: string | null;
  durationSeconds: number;
  generationTimeMs: number;
  estimatedCost: number;
  status: string;
  message: string;
}

/** Response from POST /api/videos/edit/compare. */
export interface CompareVideoEditResponse {
  sourceFileName: string;
  requestedAspectRatio?: string | null;
  detectedAspectRatio?: string | null;
  results: VideoResult[];
}

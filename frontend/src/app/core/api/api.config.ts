import { environment } from '../../../environments/environment';
import { ImageProvider, ProviderWireId } from '../models/image.models';
import { VideoProvider } from '../models/video.models';

/** Absolute backend endpoints, derived from the configured base URL. */
export const ENDPOINTS = {
  imageGenerate: `${environment.apiBaseUrl}/api/images/generate`,
  imageCompare: `${environment.apiBaseUrl}/api/images/compare`,
  imageEdit: `${environment.apiBaseUrl}/api/images/edit`,
  imageEditCompare: `${environment.apiBaseUrl}/api/images/edit/compare`,
  imageHistory: `${environment.apiBaseUrl}/api/images/history`,
  textHistory: `${environment.apiBaseUrl}/api/texts/history`,
  textGenerate: `${environment.apiBaseUrl}/api/text/generate`,
  videoGenerate: `${environment.apiBaseUrl}/api/videos/generate`,
  videoCompare: `${environment.apiBaseUrl}/api/videos/compare`,
  videoEdit: `${environment.apiBaseUrl}/api/videos/edit`,
  videoEditCompare: `${environment.apiBaseUrl}/api/videos/edit/compare`,
  videoHistory: `${environment.apiBaseUrl}/api/videos/history`,
  socialPosts: `${environment.apiBaseUrl}/api/social-posts`,
} as const;

/** Parameterized status-update endpoints (image vs text). */
export const STATUS_ENDPOINTS = {
  image: (id: string) => `${environment.apiBaseUrl}/api/images/${id}/status`,
  text: (id: string) => `${environment.apiBaseUrl}/api/texts/${id}/status`,
  video: (id: string) => `${environment.apiBaseUrl}/api/videos/${id}/status`,
} as const;

/**
 * Central provider registry. Single source of truth for how providers are
 * labeled in the UI and serialized onto the wire.
 *
 * The backend `ImageProvider` enum is { OpenAI = 1, NanoBanana = 2 } and does
 * not register a JsonStringEnumConverter, so whether it accepts the string
 * name or the numeric value is the one runtime-uncertain contract point.
 *
 * `SEND_PROVIDER_AS_STRING` flips the wire format in ONE place:
 *   true  -> sends "OpenAI" / "NanoBanana" (matches the documented contract)
 *   false -> sends 1 / 2 (numeric enum values)
 */
const SEND_PROVIDER_AS_STRING = true;

interface ProviderMeta {
  id: ImageProvider;
  label: string;
  model: string;
  wireId: ProviderWireId;
  accent: string;
}

export const PROVIDER_CONFIG: Record<ImageProvider, ProviderMeta> = {
  OpenAI: {
    id: 'OpenAI',
    label: 'OpenAI',
    model: 'gpt-image-2',
    wireId: 1,
    accent: '#10a37f',
  },
  NanoBanana: {
    id: 'NanoBanana',
    label: 'Gemini 3 Flash Image',
    model: 'gemini-3.1-flash-image',
    wireId: 2,
    accent: '#f5a524',
  },
};

export const PROVIDER_LIST: ProviderMeta[] = Object.values(PROVIDER_CONFIG);

interface VideoProviderMeta {
  id: VideoProvider;
  label: string;
  model: string;
  accent: string;
}

/** Video provider registry — the single-provider selector in the video popover. */
export const VIDEO_PROVIDER_CONFIG: Record<VideoProvider, VideoProviderMeta> = {
  OpenAI: { id: 'OpenAI', label: 'Sora 2', model: 'sora-2', accent: '#10a37f' },
  NanoBanana: { id: 'NanoBanana', label: 'Veo (Gemini)', model: 'veo-3.0-generate-001', accent: '#f5a524' },
};

export const VIDEO_PROVIDER_LIST: VideoProviderMeta[] = Object.values(VIDEO_PROVIDER_CONFIG);

/** Resolve the value to place in the request body's `provider` field. */
export function toProviderWire(provider: ImageProvider): ImageProvider | ProviderWireId {
  return SEND_PROVIDER_AS_STRING ? provider : PROVIDER_CONFIG[provider].wireId;
}

/** Display label for a stored provider value (e.g. "NanoBanana" -> "Gemini 3 Flash Image"). */
export function providerLabel(provider: string | null | undefined): string {
  if (!provider) return '';
  return PROVIDER_CONFIG[provider as ImageProvider]?.label ?? provider;
}

/** Friendly model label; legacy NanoBanana/Gemini ids are shown as "gemini-3-flash-image". */
export function modelLabel(model: string | null | undefined): string {
  if (!model) return '';
  const m = model.toLowerCase();
  if (m.includes('nanobanana') || m.includes('gemini')) return 'gemini-3.1-flash-image';
  return model;
}

import { Injectable, signal } from '@angular/core';
import {
  EditImageResponse,
  GenerateImageResponse,
  ImageProvider,
  SIZE_PRESETS,
} from '../models/image.models';
import { VideoProvider, VideoResult } from '../models/video.models';
import { GenerationRecord, TextRecord } from '../models/history.models';

export type ContentType = 'image' | 'video' | 'text';
export type ActionType = 'generate' | 'edit';
export type GenMode = 'single' | 'compare';

/** Metadata shown when a generation is reopened from history. */
export interface ReopenMeta {
  kind: 'image' | 'text';
  provider: string;
  model: string;
  generationTimeMs: number;
  estimatedCost: number;
  status?: string;
  createdAt: string;
  originalImageUrl?: string | null;
}

/**
 * Memory-only workspace state. Survives route navigation (singleton) but resets
 * on a full browser refresh. Never persisted to storage/DB.
 */
@Injectable({ providedIn: 'root' })
export class WorkspaceStore {
  // Composer inputs
  readonly contentType = signal<ContentType>('image');
  readonly action = signal<ActionType>('generate');
  readonly mode = signal<GenMode>('single');
  readonly prompt = signal('');
  readonly provider = signal<ImageProvider>('OpenAI');
  readonly sizeId = signal('story');
  readonly quality = signal('low');

  // Video settings (preserved across navigation/mode switches).
  // Sora renders 4/8/12-second clips, so those are the supported durations.
  readonly videoProvider = signal<VideoProvider>('OpenAI');
  readonly videoSize = signal('1280x720');
  readonly videoQuality = signal('medium');
  readonly videoDuration = signal(4);
  /** Video edit: keep the source video's ratio (disables manual aspect selection). */
  readonly preserveRatio = signal(true);

  // Upload (image edit)
  readonly file = signal<File | null>(null);
  readonly previewUrl = signal<string | null>(null);

  // Upload (video edit) — source video kept client-side only.
  readonly videoFile = signal<File | null>(null);
  /** Aspect ratio detected from the uploaded video (populated from the backend later). */
  readonly videoDetectedAspect = signal<string | null>(null);

  // Per-flow results
  readonly imageResult = signal<GenerateImageResponse | null>(null);
  readonly compareResults = signal<GenerateImageResponse[]>([]);
  readonly textResult = signal<string | null>(null);
  readonly editResult = signal<EditImageResponse | null>(null);
  readonly editCompareResults = signal<EditImageResponse[]>([]);
  readonly videoResult = signal<VideoResult | null>(null);
  readonly videoCompareResults = signal<VideoResult[]>([]);

  /** Metadata for a reopened-from-history generation (null for fresh work). */
  readonly meta = signal<ReopenMeta | null>(null);

  /** Clear all generated results (keeps composer inputs). */
  private clearResults(): void {
    this.imageResult.set(null);
    this.compareResults.set([]);
    this.textResult.set(null);
    this.editResult.set(null);
    this.editCompareResults.set([]);
    this.videoResult.set(null);
    this.videoCompareResults.set([]);
  }

  /**
   * Reset the whole workspace to a clean slate — mirrors a browser refresh.
   * Triggered by the sidebar "Create Post" item so a previously reopened
   * generation doesn't linger when starting fresh.
   */
  reset(): void {
    this.clearResults();
    this.meta.set(null);

    this.contentType.set('image');
    this.action.set('generate');
    this.mode.set('single');
    this.prompt.set('');
    this.provider.set('OpenAI');
    this.sizeId.set('story');
    this.quality.set('low');

    this.videoProvider.set('OpenAI');
    this.videoSize.set('1280x720');
    this.videoQuality.set('medium');
    this.videoDuration.set(4);
    this.preserveRatio.set(true);

    const preview = this.previewUrl();
    if (preview) URL.revokeObjectURL(preview);
    this.file.set(null);
    this.previewUrl.set(null);

    this.videoFile.set(null);
    this.videoDetectedAspect.set(null);
  }

  /** Reopen an image (generate or edit) history record into the workspace. */
  loadImageRecord(r: GenerationRecord): void {
    const isEdit = r.type === 'edit';
    this.clearResults();
    this.contentType.set('image');
    this.action.set(isEdit ? 'edit' : 'generate');
    this.mode.set('single');
    this.prompt.set(r.prompt);
    this.provider.set(this.toProvider(r.provider));
    if (r.size) {
      const preset = SIZE_PRESETS.find((p) => p.value === r.size);
      if (preset) this.sizeId.set(preset.id);
    }
    if (r.quality) this.quality.set(r.quality);

    if (isEdit) {
      this.editResult.set({
        imageId: r.id,
        provider: r.provider,
        model: r.model,
        prompt: r.prompt,
        originalFileName: '',
        originalImageUrl: r.originalImageUrl ?? '',
        generatedFileName: '',
        publicUrl: r.imageUrl,
        generationTimeMs: r.generationTimeMs,
      });
    } else {
      this.imageResult.set({
        imageId: r.id,
        provider: r.provider,
        model: r.model,
        prompt: r.prompt,
        fileName: '',
        publicUrl: r.imageUrl,
      });
    }

    this.meta.set({
      kind: 'image',
      provider: r.provider,
      model: r.model,
      generationTimeMs: r.generationTimeMs,
      estimatedCost: r.estimatedCost,
      status: r.status,
      createdAt: r.createdAt,
      originalImageUrl: r.originalImageUrl,
    });
  }

  /** Reopen a text history record into the workspace. */
  loadTextRecord(r: TextRecord): void {
    this.clearResults();
    this.contentType.set('text');
    this.action.set('generate');
    this.mode.set('single');
    this.prompt.set(r.prompt);
    this.provider.set(this.toProvider(r.provider));
    this.textResult.set(r.generatedText);

    this.meta.set({
      kind: 'text',
      provider: r.provider,
      model: r.model,
      generationTimeMs: r.generationTimeMs,
      estimatedCost: r.estimatedCost,
      status: r.status,
      createdAt: r.createdAt,
    });
  }

  private toProvider(provider: string): ImageProvider {
    return provider === 'NanoBanana' ? 'NanoBanana' : 'OpenAI';
  }
}

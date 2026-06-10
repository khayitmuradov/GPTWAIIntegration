import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  afterRenderEffect,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { ModelLabelPipe, ProviderLabelPipe } from '../../shared/ui/display.pipes';
import { FormsModule } from '@angular/forms';
import { ConnectedPosition, OverlayModule } from '@angular/cdk/overlay';
import { ImageApiService } from '../../core/api/image-api.service';
import { TextApiService } from '../../core/api/text-api.service';
import { VideoApiService } from '../../core/api/video-generation.service';
import {
  PROVIDER_CONFIG,
  PROVIDER_LIST,
  VIDEO_PROVIDER_CONFIG,
  VIDEO_PROVIDER_LIST,
} from '../../core/api/api.config';
import {
  EditImageResponse,
  GenerateImageResponse,
  ImageProvider,
  QUALITY_OPTIONS,
  SIZE_PRESETS,
} from '../../core/models/image.models';
import {
  EditVideoResponse,
  VIDEO_SIZE_PRESETS,
  VideoProvider,
  VideoResult,
} from '../../core/models/video.models';
import { copyToClipboard, downloadImage, resolveImageUrl } from '../../core/services/media.util';
import { ToastService } from '../../core/services/toast.service';
import {
  ActionType,
  ContentType,
  GenMode,
  WorkspaceStore,
} from '../../core/services/workspace-store';
import { Button } from '../../shared/ui/button/button';
import { Icon, IconName } from '../../shared/ui/icon/icon';
import { Spinner } from '../../shared/ui/spinner/spinner';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { ImageResultCard } from './image-result-card/image-result-card';
import { ComparisonCard } from './comparison-card/comparison-card';
import { VideoUpload } from './video-upload/video-upload';

/** Discriminator for which result view to render. */
type ResultMode =
  | 'image'
  | 'compare'
  | 'edit'
  | 'edit-compare'
  | 'text'
  | 'video'
  | 'video-compare';

interface Choice<T> {
  id: T;
  label: string;
  icon?: IconName;
}

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

@Component({
  selector: 'app-workspace',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    OverlayModule,
    DatePipe,
    DecimalPipe,
    CurrencyPipe,
    ProviderLabelPipe,
    ModelLabelPipe,
    Button,
    Icon,
    Spinner,
    EmptyState,
    ImageResultCard,
    ComparisonCard,
    VideoUpload,
  ],
  templateUrl: './workspace.html',
  styleUrl: './workspace.scss',
})
export class Workspace {
  private readonly imageApi = inject(ImageApiService);
  private readonly textApi = inject(TextApiService);
  private readonly videoApi = inject(VideoApiService);
  private readonly toast = inject(ToastService);
  private readonly store = inject(WorkspaceStore);

  protected readonly providers = PROVIDER_LIST;
  protected readonly sizes = SIZE_PRESETS;
  protected readonly qualities = QUALITY_OPTIONS;
  protected readonly acceptAttr = '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp';

  protected readonly contentTypes: Choice<ContentType>[] = [
    { id: 'image', label: 'Image', icon: 'image' },
    { id: 'video', label: 'Video', icon: 'video' },
    { id: 'text', label: 'Text', icon: 'text' },
  ];

  // ----- Video option sets -----
  protected readonly videoProviders = VIDEO_PROVIDER_LIST;
  // Exact Sora pixel resolutions (1080p auto-uses sora-2-pro on the backend).
  protected readonly videoSizes = VIDEO_SIZE_PRESETS;
  protected readonly videoQualities = ['low', 'medium', 'high'];
  // Sora generates 4/8/12-second clips (it does not support 6/10).
  protected readonly videoDurations = [4, 8, 12];

  // ----- Persistable workspace state (lives in the memory-only store) -----
  protected readonly contentType = this.store.contentType;
  protected readonly action = this.store.action;
  protected readonly mode = this.store.mode;
  protected readonly prompt = this.store.prompt;
  protected readonly provider = this.store.provider;
  protected readonly sizeId = this.store.sizeId;
  protected readonly quality = this.store.quality;
  protected readonly videoProvider = this.store.videoProvider;
  protected readonly videoSize = this.store.videoSize;
  protected readonly videoQuality = this.store.videoQuality;
  protected readonly videoDuration = this.store.videoDuration;
  protected readonly preserveRatio = this.store.preserveRatio;
  protected readonly videoFile = this.store.videoFile;
  protected readonly videoDetectedAspect = this.store.videoDetectedAspect;
  protected readonly videoCompareResults = this.store.videoCompareResults;

  /** Model id for the selected video provider. */
  protected readonly videoModel = computed(() => VIDEO_PROVIDER_CONFIG[this.videoProvider()].model);
  protected readonly file = this.store.file;
  protected readonly previewUrl = this.store.previewUrl;
  protected readonly imageResult = this.store.imageResult;
  protected readonly compareResults = this.store.compareResults;
  protected readonly textResult = this.store.textResult;
  protected readonly editResult = this.store.editResult;
  protected readonly editCompareResults = this.store.editCompareResults;
  protected readonly videoResult = this.store.videoResult;
  protected readonly meta = this.store.meta;

  /** Backend-origin URL for the generated video file. */
  protected readonly videoUrl = computed(() => resolveImageUrl(this.videoResult()?.publicUrl));

  /** Actual gpt-image size sent to the API for the selected preset. */
  protected readonly sizeValue = computed(
    () => this.sizes.find((s) => s.id === this.sizeId())?.value ?? '1024x1024',
  );

  // Settings popover (model / size / quality).
  protected readonly settingsOpen = signal(false);
  protected readonly overlayPositions: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 8 },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -8 },
  ];

  // Transient UI state (not persisted across navigation).
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly active = signal(false);

  // ----- Derived visibility -----
  protected readonly isImage = computed(() => this.contentType() === 'image');
  protected readonly isVideo = computed(() => this.contentType() === 'video');
  protected readonly isText = computed(() => this.contentType() === 'text');
  protected readonly isEdit = computed(() => this.action() === 'edit');
  protected readonly isCompare = computed(() => this.mode() === 'compare');

  /** Edit toggle — image ("Edit Image") and video ("Edit Video"). */
  protected readonly showEditToggle = computed(() => this.isImage() || this.isVideo());
  /** Compare toggle — image and video. */
  protected readonly showModeSwitch = computed(() => this.isImage() || this.isVideo());
  /** Settings popover applies to image (model/size/quality) and video (model/aspect/quality/duration). */
  protected readonly showSettings = computed(() => this.isImage() || this.isVideo());
  /** Model is a Single-mode concept (Compare uses every provider). */
  protected readonly showModelInPopover = computed(() => this.isImage() && this.mode() === 'single');
  protected readonly showUpload = computed(() => this.isImage() && this.isEdit());
  protected readonly showGenerate = computed(() => this.isImage() || this.isText() || this.isVideo());

  /** Video-to-video edit mode. */
  protected readonly isVideoEdit = computed(() => this.isVideo() && this.isEdit());
  /** Aspect selection is locked while preserving the source video's ratio. */
  protected readonly preserveOnForEdit = computed(() => this.isVideoEdit() && this.preserveRatio());

  protected readonly canGenerate = computed(() => {
    if (this.prompt().trim().length === 0) return false;
    if (this.isImage() && this.isEdit() && !this.file()) return false;
    if (this.isVideoEdit() && !this.videoFile()) return false;
    return true;
  });

  protected readonly placeholder = computed(() => {
    if (this.isText()) {
      return 'Describe your campaign brief — e.g. We are among the best workplaces in Asia';
    }
    if (this.isVideo()) {
      return this.isEdit()
        ? 'Describe how to transform your video — e.g. Add cinematic color grading and slow motion'
        : 'Describe the video you want to create…';
    }
    if (this.isEdit()) {
      return 'Describe how to transform the uploaded image — e.g. Add an award badge and brand colors';
    }
    return 'Describe the workplace culture visual you want to create…';
  });

  // Settings summary shown on the compact toolbar button.
  protected readonly providerModel = computed(() => PROVIDER_CONFIG[this.provider()].model);
  protected readonly sizeLabel = computed(
    () => this.sizes.find((s) => s.id === this.sizeId())?.label ?? '',
  );
  protected readonly qualityLabel = computed(
    () => this.qualities.find((o) => o.value === this.quality())?.label ?? this.quality(),
  );
  protected readonly settingsSummary = computed(() => {
    if (this.isVideo()) {
      const sizeLabel = this.preserveOnForEdit() ? 'Original' : this.videoSize();
      const parts: string[] = [];
      // Compare runs every provider, so the single model id is omitted (mirrors images).
      if (!this.isCompare()) parts.push(this.videoModel());
      parts.push(sizeLabel, this.videoQuality(), `${this.videoDuration()}s`);
      return parts.join(' · ');
    }
    const parts: string[] = [];
    if (!this.isCompare()) parts.push(this.providerModel());
    parts.push(this.sizeLabel(), this.qualityLabel());
    return parts.join(' · ');
  });

  protected readonly resultMode = computed<ResultMode>(() => {
    if (this.isVideo()) return this.isCompare() ? 'video-compare' : 'video';
    if (this.isText()) return 'text';
    if (this.isEdit()) return this.isCompare() ? 'edit-compare' : 'edit';
    return this.isCompare() ? 'compare' : 'image';
  });

  // Adapters so the existing image cards can render edit responses.
  protected readonly editResultCard = computed(() => {
    const r = this.editResult();
    return r ? this.toCard(r) : null;
  });
  protected readonly editCompareCards = computed(() => this.editCompareResults().map((r) => this.toCard(r)));

  /** Whether any generated content exists (drives result visibility across navigation). */
  protected readonly hasOutput = computed(
    () =>
      !!this.imageResult() ||
      this.compareResults().length > 0 ||
      !!this.textResult() ||
      !!this.editResult() ||
      this.editCompareResults().length > 0 ||
      !!this.videoResult() ||
      this.videoCompareResults().length > 0,
  );

  /** Results stay visible whenever there's content/activity — not just on focus. */
  protected readonly showResults = computed(
    () => this.active() || this.loading() || !!this.error() || this.hasOutput(),
  );

  // ----- Prompt section root (focus / click-outside) -----
  private readonly composerRef = viewChild<ElementRef<HTMLElement>>('composer');
  private readonly settingsBtnRef = viewChild<ElementRef<HTMLElement>>('settingsBtn');
  private readonly promptInput = viewChild<ElementRef<HTMLTextAreaElement>>('promptInput');

  // Auto-size the prompt box when its value is set programmatically — e.g.
  // "Open in Create Post" pre-fills a long prompt, which fires no input event.
  // Runs after render so the new [ngModel] value is in the DOM before measuring.
  // (Live typing is still handled synchronously by the (input) handler.)
  private readonly autoSizePrompt = afterRenderEffect(() => {
    this.prompt();
    const el = this.promptInput()?.nativeElement;
    if (el) {
      this.autoGrow(el);
    }
  });

  protected activate(): void {
    this.active.set(true);
  }

  protected toggleSettings(): void {
    this.settingsOpen.update((v) => !v);
  }

  /** CDK overlay reports a click outside the popover; ignore clicks on the trigger button. */
  protected onSettingsOutsideClick(event: MouseEvent): void {
    const btn = this.settingsBtnRef()?.nativeElement;
    if (btn && btn.contains(event.target as Node)) return;
    this.settingsOpen.set(false);
  }

  @HostListener('document:pointerdown', ['$event'])
  protected onDocumentPointerDown(event: PointerEvent): void {
    if (!this.active()) return;
    const target = event.target as HTMLElement;
    // Clicks inside the floating popover (body-level) must not collapse the toolbar.
    if (target.closest?.('.settings-popover')) return;
    const root = this.composerRef()?.nativeElement;
    if (root && !root.contains(target)) {
      this.active.set(false);
      this.settingsOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.active.set(false);
    this.settingsOpen.set(false);
  }

  protected onComposerFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as HTMLElement | null;
    if (!next) {
      return; // focus left to nothing — outside-click handler decides.
    }
    // The settings popover lives in a body-level CDK overlay; treat it as "inside".
    if (next.closest?.('.settings-popover')) {
      return;
    }
    const root = this.composerRef()?.nativeElement;
    if (root && !root.contains(next)) {
      this.active.set(false);
      this.settingsOpen.set(false);
    }
  }

  protected autoGrow(el: HTMLTextAreaElement): void {
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }

  // ----- Selection handlers -----
  protected setContentType(type: ContentType): void {
    this.contentType.set(type);
    // Preserve action/mode and uploaded files across switches; just clear transient UI.
    this.settingsOpen.set(false);
    this.error.set(null);
    this.meta.set(null);
  }

  /** Edit Image is a toggle: on → image edit, off → generation. */
  protected toggleEdit(): void {
    this.action.set(this.isEdit() ? 'generate' : 'edit');
    this.error.set(null);
  }

  /** Compare is a toggle: on → compare across providers, off → single. */
  protected toggleCompare(): void {
    this.mode.set(this.isCompare() ? 'single' : 'compare');
    this.error.set(null);
  }

  // ----- File upload -----
  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      this.toast.error('Unsupported file', 'Use a PNG, JPG, JPEG or WEBP image.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      this.toast.error('File too large', 'Maximum image size is 10 MB.');
      return;
    }
    this.revokePreview();
    this.file.set(file);
    this.previewUrl.set(URL.createObjectURL(file));
  }

  protected clearFile(): void {
    this.revokePreview();
    this.file.set(null);
    this.previewUrl.set(null);
  }

  private revokePreview(): void {
    const url = this.previewUrl();
    if (url) URL.revokeObjectURL(url);
  }

  // ----- Generation -----
  protected generate(): void {
    const prompt = this.prompt().trim();
    if (!this.canGenerate() || this.loading()) return;

    this.loading.set(true);
    this.error.set(null);
    this.meta.set(null);

    // Video flows mirror the image flows (generate / compare / edit / edit-compare).
    if (this.isVideo()) {
      if (this.isEdit()) {
        this.isCompare() ? this.runVideoEditCompare(prompt) : this.runVideoEdit(prompt);
      } else {
        this.isCompare() ? this.runVideoCompare(prompt) : this.runVideo(prompt);
      }
      return;
    }

    if (this.isText()) {
      this.runText(prompt);
      return;
    }

    // Image flows.
    if (this.isEdit()) {
      this.isCompare() ? this.runEditCompare(prompt) : this.runEditSingle(prompt);
    } else {
      this.isCompare() ? this.runCompare(prompt) : this.runImage(prompt);
    }
  }

  private runImage(prompt: string): void {
    this.imageApi
      .generate({ provider: this.provider(), prompt, size: this.sizeValue(), quality: this.quality() })
      .subscribe({
        next: (res) => {
          this.imageResult.set(res);
          this.loading.set(false);
        },
        error: () => this.fail('Generation failed. Check the backend and try again.'),
      });
  }

  private runCompare(prompt: string): void {
    this.imageApi.compare({ prompt, size: this.sizeValue(), quality: this.quality() }).subscribe({
      next: (res) => {
        this.compareResults.set(res.results ?? []);
        this.loading.set(false);
      },
      error: () => this.fail('Comparison failed. Check the backend and try again.'),
    });
  }

  private runText(prompt: string): void {
    this.textApi.generate(prompt).subscribe({
      next: (res) => {
        this.textResult.set(res.generatedText);
        this.loading.set(false);
      },
      error: () => this.fail('Text generation failed. Check the backend and try again.'),
    });
  }

  private runVideo(prompt: string): void {
    this.videoApi
      .generate({
        provider: this.videoProvider(),
        prompt,
        model: this.videoModel(),
        size: this.videoSize(),
        quality: this.videoQuality(),
        durationSeconds: this.videoDuration(),
      })
      .subscribe({
        next: (res) => {
          this.videoResult.set(res);
          this.loading.set(false);
        },
        error: () =>
          this.fail('Video generation failed. Check the backend and try again — it can take a minute.'),
      });
  }

  private runVideoCompare(prompt: string): void {
    this.videoApi
      .compare({
        prompt,
        size: this.videoSize(),
        quality: this.videoQuality(),
        durationSeconds: this.videoDuration(),
      })
      .subscribe({
        next: (res) => {
          this.videoCompareResults.set(res.results ?? []);
          this.loading.set(false);
        },
        error: () => this.fail('Video comparison failed. Check the backend and try again.'),
      });
  }

  private runVideoEdit(prompt: string): void {
    const file = this.videoFile();
    if (!file) {
      this.fail('Please upload a video to edit.');
      return;
    }
    this.videoApi
      .edit({
        file,
        prompt,
        provider: this.videoProvider(),
        model: this.videoModel(),
        size: this.videoSize(),
        quality: this.videoQuality(),
        durationSeconds: this.videoDuration(),
        preserveOriginalRatio: this.preserveRatio(),
      })
      .subscribe({
        next: (res) => {
          this.videoDetectedAspect.set(res.detectedAspectRatio ?? null);
          this.videoResult.set(this.toVideoResult(res));
          this.loading.set(false);
        },
        error: () =>
          this.fail('Video edit failed. Check the backend and try again — it can take a minute.'),
      });
  }

  private runVideoEditCompare(prompt: string): void {
    const file = this.videoFile();
    if (!file) {
      this.fail('Please upload a video to edit.');
      return;
    }
    this.videoApi
      .editCompare({
        file,
        prompt,
        size: this.videoSize(),
        quality: this.videoQuality(),
        durationSeconds: this.videoDuration(),
        preserveOriginalRatio: this.preserveRatio(),
      })
      .subscribe({
        next: (res) => {
          this.videoDetectedAspect.set(res.detectedAspectRatio ?? null);
          this.videoCompareResults.set(res.results ?? []);
          this.loading.set(false);
        },
        error: () => this.fail('Video edit comparison failed. Check the backend and try again.'),
      });
  }

  // ----- Video upload -----
  protected onVideoSelected(file: File): void {
    const okType =
      ['video/mp4', 'video/quicktime', 'video/webm'].includes(file.type) ||
      /\.(mp4|mov|webm)$/i.test(file.name);
    if (!okType) {
      this.toast.error('Unsupported file', 'Use an MP4, MOV or WEBM video.');
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      this.toast.error('File too large', 'Maximum video size is 100 MB.');
      return;
    }
    this.videoFile.set(file);
    this.videoDetectedAspect.set(null); // populated from the edit response
  }

  protected clearVideoFile(): void {
    this.videoFile.set(null);
    this.videoDetectedAspect.set(null);
  }

  /** Adapt a single-edit response into the unified VideoResult the player renders. */
  private toVideoResult(e: EditVideoResponse): VideoResult {
    return {
      id: e.videoId,
      provider: e.provider,
      model: e.model,
      prompt: e.prompt,
      fileName: e.fileName,
      publicUrl: e.publicUrl,
      durationSeconds: e.durationSeconds,
      aspectRatio: e.aspectRatio,
      generationTimeMs: e.generationTimeMs,
      estimatedCost: e.estimatedCost,
      status: e.status,
      createdAt: new Date().toISOString(),
    };
  }

  /** Resolve a backend-relative video URL to the API origin (for the players). */
  protected videoSrc(url: string | null | undefined): string {
    return resolveImageUrl(url);
  }

  /** Friendly video provider label (Sora 2 / Veo) — distinct from the image provider labels. */
  protected videoProviderLabel(provider: string): string {
    return VIDEO_PROVIDER_CONFIG[provider as VideoProvider]?.label ?? provider;
  }

  private runEditSingle(prompt: string): void {
    const file = this.file();
    if (!file) {
      this.fail('Please upload an image to edit.');
      return;
    }
    this.imageApi
      .edit({ file, prompt, provider: this.provider(), size: this.sizeValue(), quality: this.quality() })
      .subscribe({
        next: (res) => {
          this.editResult.set(res);
          this.loading.set(false);
        },
        error: () => this.fail('Image edit failed. Check the backend and try again.'),
      });
  }

  private runEditCompare(prompt: string): void {
    const file = this.file();
    if (!file) {
      this.fail('Please upload an image to edit.');
      return;
    }
    this.imageApi.editCompare({ file, prompt, size: this.sizeValue(), quality: this.quality() }).subscribe({
      next: (res) => {
        this.editCompareResults.set(res.results ?? []);
        this.loading.set(false);
      },
      error: () => this.fail('Edit comparison failed. Check the backend and try again.'),
    });
  }

  private fail(message: string): void {
    this.error.set(message);
    this.loading.set(false);
  }

  protected tagFor(index: number): string {
    return String.fromCharCode(65 + index);
  }

  protected async copyText(): Promise<void> {
    const text = this.textResult();
    if (!text) return;
    const ok = await copyToClipboard(text);
    ok ? this.toast.success('Copied to clipboard') : this.toast.error('Copy failed');
  }

  protected async downloadVideo(): Promise<void> {
    const v = this.videoResult();
    if (!v) return;
    await downloadImage(v.publicUrl, v.fileName);
  }

  private toCard(e: EditImageResponse): GenerateImageResponse {
    return {
      imageId: e.imageId,
      provider: e.provider,
      model: e.model,
      prompt: e.prompt,
      fileName: e.generatedFileName,
      publicUrl: e.publicUrl,
      error: e.error,
    };
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConnectedPosition, OverlayModule } from '@angular/cdk/overlay';
import { ImageApiService } from '../../core/api/image-api.service';
import { TextApiService } from '../../core/api/text-api.service';
import { PROVIDER_CONFIG, PROVIDER_LIST } from '../../core/api/api.config';
import {
  EditImageResponse,
  GenerateImageResponse,
  ImageProvider,
  QUALITY_OPTIONS,
  SIZE_PRESETS,
} from '../../core/models/image.models';
import { copyToClipboard } from '../../core/services/media.util';
import { ToastService } from '../../core/services/toast.service';
import { Button } from '../../shared/ui/button/button';
import { Icon, IconName } from '../../shared/ui/icon/icon';
import { Spinner } from '../../shared/ui/spinner/spinner';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { ImageResultCard } from './image-result-card/image-result-card';
import { ComparisonCard } from './comparison-card/comparison-card';

export type ContentType = 'image' | 'video' | 'text';
export type ActionType = 'generate' | 'edit';
export type GenMode = 'single' | 'compare';
/** Discriminator for which result view to render. */
type ResultMode = 'image' | 'compare' | 'edit' | 'edit-compare' | 'text' | 'video';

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
    Button,
    Icon,
    Spinner,
    EmptyState,
    ImageResultCard,
    ComparisonCard,
  ],
  templateUrl: './workspace.html',
  styleUrl: './workspace.scss',
})
export class Workspace {
  private readonly imageApi = inject(ImageApiService);
  private readonly textApi = inject(TextApiService);
  private readonly toast = inject(ToastService);

  protected readonly providers = PROVIDER_LIST;
  protected readonly sizes = SIZE_PRESETS;
  protected readonly qualities = QUALITY_OPTIONS;
  protected readonly acceptAttr = '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp';

  protected readonly contentTypes: Choice<ContentType>[] = [
    { id: 'image', label: 'Image', icon: 'image' },
    { id: 'video', label: 'Video', icon: 'video' },
    { id: 'text', label: 'Text', icon: 'text' },
  ];

  // ----- Hierarchy state: Content type -> Action -> Mode -----
  protected readonly contentType = signal<ContentType>('image');
  protected readonly action = signal<ActionType>('generate');
  protected readonly mode = signal<GenMode>('single');

  // Shared inputs
  protected readonly prompt = signal('');
  protected readonly provider = signal<ImageProvider>('OpenAI');
  protected readonly sizeId = signal('story');
  protected readonly quality = signal('low');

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

  // Upload (image edit)
  protected readonly file = signal<File | null>(null);
  protected readonly previewUrl = signal<string | null>(null);

  // Request state
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  // Per-flow results
  protected readonly imageResult = signal<GenerateImageResponse | null>(null);
  protected readonly compareResults = signal<GenerateImageResponse[]>([]);
  protected readonly textResult = signal<string | null>(null);
  protected readonly editResult = signal<EditImageResponse | null>(null);
  protected readonly editCompareResults = signal<EditImageResponse[]>([]);

  // Controls stay hidden until the prompt is focused.
  protected readonly active = signal(false);

  // ----- Derived visibility -----
  protected readonly isImage = computed(() => this.contentType() === 'image');
  protected readonly isVideo = computed(() => this.contentType() === 'video');
  protected readonly isText = computed(() => this.contentType() === 'text');
  protected readonly isEdit = computed(() => this.action() === 'edit');
  protected readonly isCompare = computed(() => this.mode() === 'compare');

  /** "Edit Image" toggle — image only (off = generate, on = edit). */
  protected readonly showEditToggle = computed(() => this.isImage());
  /** Compare toggle — available for media types (Video keeps the architecture). */
  protected readonly showModeSwitch = computed(() => this.isImage() || this.isVideo());
  /** Settings popover (model/size/quality) applies to image flows. */
  protected readonly showSettings = computed(() => this.isImage());
  /** Model is a Single-mode concept (Compare uses every provider). */
  protected readonly showModelInPopover = computed(() => this.isImage() && this.mode() === 'single');
  protected readonly showUpload = computed(() => this.isImage() && this.isEdit());
  /** Real action button (Video is a placeholder for now). */
  protected readonly showGenerate = computed(() => this.isImage() || this.isText());

  protected readonly canGenerate = computed(() => {
    if (this.isVideo()) return false;
    if (this.prompt().trim().length === 0) return false;
    if (this.isImage() && this.isEdit() && !this.file()) return false;
    return true;
  });

  protected readonly placeholder = computed(() => {
    if (this.isText()) {
      return 'Describe your campaign brief — e.g. We are among the best workplaces in Asia';
    }
    if (this.isVideo()) {
      return 'Describe the video you want to create…';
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
    const parts: string[] = [];
    if (!this.isCompare()) parts.push(this.providerModel());
    parts.push(this.sizeLabel(), this.qualityLabel());
    return parts.join(' · ');
  });

  protected readonly resultMode = computed<ResultMode>(() => {
    if (this.isVideo()) return 'video';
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

  // ----- Prompt section root (focus / click-outside) -----
  private readonly composerRef = viewChild<ElementRef<HTMLElement>>('composer');
  private readonly settingsBtnRef = viewChild<ElementRef<HTMLElement>>('settingsBtn');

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
    // Reset to a predictable action/mode for the new type.
    this.action.set('generate');
    this.mode.set('single');
    this.settingsOpen.set(false);
    this.error.set(null);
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

  private toCard(e: EditImageResponse): GenerateImageResponse {
    return {
      imageId: e.imageId,
      provider: e.provider,
      model: e.model,
      prompt: e.prompt,
      fileName: e.generatedFileName,
      publicUrl: e.publicUrl,
    };
  }
}

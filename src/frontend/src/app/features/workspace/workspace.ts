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
import { ImageApiService } from '../../core/api/image-api.service';
import { TextApiService } from '../../core/api/text-api.service';
import { PROVIDER_LIST } from '../../core/api/api.config';
import {
  EditImageResponse,
  GenerateImageResponse,
  ImageProvider,
  QUALITY_OPTIONS,
  SIZE_OPTIONS,
} from '../../core/models/image.models';
import { copyToClipboard } from '../../core/services/media.util';
import { ToastService } from '../../core/services/toast.service';
import { Button } from '../../shared/ui/button/button';
import { Icon, IconName } from '../../shared/ui/icon/icon';
import { Spinner } from '../../shared/ui/spinner/spinner';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { ImageResultCard } from './image-result-card/image-result-card';
import { ComparisonCard } from './comparison-card/comparison-card';

export type GenMode = 'image' | 'compare' | 'text' | 'edit';

interface ModeMeta {
  id: GenMode;
  label: string;
  icon: IconName;
}

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

@Component({
  selector: 'app-workspace',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Button, Icon, Spinner, EmptyState, ImageResultCard, ComparisonCard],
  templateUrl: './workspace.html',
  styleUrl: './workspace.scss',
})
export class Workspace {
  private readonly imageApi = inject(ImageApiService);
  private readonly textApi = inject(TextApiService);
  private readonly toast = inject(ToastService);

  protected readonly providers = PROVIDER_LIST;
  protected readonly sizes = SIZE_OPTIONS;
  protected readonly qualities = QUALITY_OPTIONS;
  protected readonly acceptAttr = '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp';

  protected readonly modes: ModeMeta[] = [
    { id: 'image', label: 'Image', icon: 'image' },
    { id: 'compare', label: 'Compare', icon: 'compare' },
    { id: 'text', label: 'Text', icon: 'text' },
    { id: 'edit', label: 'Edit', icon: 'edit' },
  ];

  // Composer state
  protected readonly mode = signal<GenMode>('image');
  protected readonly prompt = signal('');
  protected readonly provider = signal<ImageProvider>('OpenAI');
  protected readonly size = signal('1536x1024');
  protected readonly quality = signal('medium');
  /** In Edit mode, compare both providers (hides the provider selector). */
  protected readonly compareEdit = signal(false);

  // Upload state (Edit mode)
  protected readonly file = signal<File | null>(null);
  protected readonly previewUrl = signal<string | null>(null);

  // Request state
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  // Per-mode results
  protected readonly imageResult = signal<GenerateImageResponse | null>(null);
  protected readonly compareResults = signal<GenerateImageResponse[]>([]);
  protected readonly textResult = signal<string | null>(null);
  protected readonly editResult = signal<EditImageResponse | null>(null);
  protected readonly editCompareResults = signal<EditImageResponse[]>([]);

  // The composer stays minimal (prompt only) until the prompt is focused.
  protected readonly active = signal(false);

  protected readonly isEdit = computed(() => this.mode() === 'edit');
  protected readonly showProvider = computed(
    () => this.mode() === 'image' || (this.isEdit() && !this.compareEdit()),
  );
  protected readonly showSizeQuality = computed(() => this.mode() !== 'text');

  protected readonly canGenerate = computed(() => {
    if (this.prompt().trim().length === 0) {
      return false;
    }
    if (this.isEdit() && !this.file()) {
      return false;
    }
    return true;
  });

  protected readonly generateLabel = computed(() => (this.isEdit() ? 'Edit Image' : 'Generate'));

  protected readonly placeholder = computed(() => {
    switch (this.mode()) {
      case 'text':
        return 'Describe your campaign brief — e.g. We are among the best workplaces in Asia';
      case 'edit':
        return 'Describe how to transform the uploaded image — e.g. Add an award badge and brand colors';
      default:
        return 'Describe the workplace culture visual you want to create…';
    }
  });

  // Adapters so the existing result cards can render edit responses.
  protected readonly editResultCard = computed(() => {
    const r = this.editResult();
    return r ? this.toCard(r) : null;
  });
  protected readonly editCompareCards = computed(() => this.editCompareResults().map((r) => this.toCard(r)));

  /** Root of the prompt section — used for click-outside / focus-out detection. */
  private readonly composerRef = viewChild<ElementRef<HTMLElement>>('composer');

  /** Reveal the controls when the prompt gains focus (Image mode is the default). */
  protected activate(): void {
    this.active.set(true);
  }

  /** Close the contextual controls when a click lands outside the prompt section. */
  @HostListener('document:pointerdown', ['$event'])
  protected onDocumentPointerDown(event: PointerEvent): void {
    if (!this.active()) {
      return;
    }
    const root = this.composerRef()?.nativeElement;
    if (root && !root.contains(event.target as Node)) {
      this.active.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.active.set(false);
  }

  /** Close on keyboard tab-out (focus moved to a real element outside the prompt section). */
  protected onComposerFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    const root = this.composerRef()?.nativeElement;
    if (next && root && !root.contains(next)) {
      this.active.set(false);
    }
  }

  /** Grow the textarea to fit its content (capped, then scrolls). */
  protected autoGrow(el: HTMLTextAreaElement): void {
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }

  protected setMode(mode: GenMode): void {
    this.mode.set(mode);
    this.error.set(null);
  }

  // ---------- File upload ----------
  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // allow re-selecting the same file later
    if (!file) {
      return;
    }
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
    if (url) {
      URL.revokeObjectURL(url);
    }
  }

  // ---------- Generation ----------
  protected generate(): void {
    const prompt = this.prompt().trim();
    if (!this.canGenerate() || this.loading()) {
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    switch (this.mode()) {
      case 'image':
        this.runImage(prompt);
        break;
      case 'compare':
        this.runCompare(prompt);
        break;
      case 'text':
        this.runText(prompt);
        break;
      case 'edit':
        this.runEdit(prompt);
        break;
    }
  }

  private runImage(prompt: string): void {
    this.imageApi
      .generate({ provider: this.provider(), prompt, size: this.size(), quality: this.quality() })
      .subscribe({
        next: (res) => {
          this.imageResult.set(res);
          this.loading.set(false);
        },
        error: () => this.fail('Generation failed. Check the backend and try again.'),
      });
  }

  private runCompare(prompt: string): void {
    this.imageApi.compare({ prompt, size: this.size(), quality: this.quality() }).subscribe({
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

  private runEdit(prompt: string): void {
    const file = this.file();
    if (!file) {
      this.fail('Please upload an image to edit.');
      return;
    }

    if (this.compareEdit()) {
      this.imageApi
        .editCompare({ file, prompt, size: this.size(), quality: this.quality() })
        .subscribe({
          next: (res) => {
            this.editCompareResults.set(res.results ?? []);
            this.loading.set(false);
          },
          error: () => this.fail('Edit comparison failed. Check the backend and try again.'),
        });
      return;
    }

    this.imageApi
      .edit({ file, prompt, provider: this.provider(), size: this.size(), quality: this.quality() })
      .subscribe({
        next: (res) => {
          this.editResult.set(res);
          this.loading.set(false);
        },
        error: () => this.fail('Image edit failed. Check the backend and try again.'),
      });
  }

  private fail(message: string): void {
    this.error.set(message);
    this.loading.set(false);
  }

  protected tagFor(index: number): string {
    return String.fromCharCode(65 + index); // A, B, ...
  }

  protected async copyText(): Promise<void> {
    const text = this.textResult();
    if (!text) {
      return;
    }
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

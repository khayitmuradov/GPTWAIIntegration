import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ImageApiService } from '../../core/api/image-api.service';
import { TextApiService } from '../../core/api/text-api.service';
import { PROVIDER_LIST } from '../../core/api/api.config';
import {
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

export type GenMode = 'image' | 'compare' | 'text';

interface ModeMeta {
  id: GenMode;
  label: string;
  icon: IconName;
}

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

  protected readonly modes: ModeMeta[] = [
    { id: 'image', label: 'Image', icon: 'image' },
    { id: 'compare', label: 'Compare', icon: 'compare' },
    { id: 'text', label: 'Text', icon: 'text' },
  ];

  // Composer state
  protected readonly mode = signal<GenMode>('image');
  protected readonly prompt = signal('');
  protected readonly provider = signal<ImageProvider>('OpenAI');
  protected readonly size = signal('1536x1024');
  protected readonly quality = signal('medium');

  // Request state
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  // Per-mode results
  protected readonly imageResult = signal<GenerateImageResponse | null>(null);
  protected readonly compareResults = signal<GenerateImageResponse[]>([]);
  protected readonly textResult = signal<string | null>(null);

  // The composer stays minimal (prompt only) until the prompt is focused.
  protected readonly active = signal(false);
  protected readonly showOptions = computed(() => this.active() && this.mode() !== 'text');
  protected readonly showModel = computed(() => this.mode() === 'image');
  protected readonly hasInput = computed(() => this.prompt().trim().length > 0);

  protected readonly placeholder = computed(() =>
    this.mode() === 'text'
      ? 'Describe your campaign brief — e.g. We are among the best workplaces in Asia'
      : 'Describe the workplace culture visual you want to create…',
  );

  /** Reveal the controls when the prompt gains focus (Image mode is the default). */
  protected activate(): void {
    this.active.set(true);
  }

  protected setMode(mode: GenMode): void {
    this.mode.set(mode);
    this.error.set(null);
  }

  protected generate(): void {
    const prompt = this.prompt().trim();
    if (!prompt || this.loading()) {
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
}

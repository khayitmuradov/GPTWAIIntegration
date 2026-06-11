import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { forkJoin } from 'rxjs';
import { HistoryApiService } from '../../core/api/history-api.service';
import { GenerationRecord, VideoRecord } from '../../core/models/history.models';
import { VideoProvider } from '../../core/models/video.models';
import { VIDEO_PROVIDER_CONFIG } from '../../core/api/api.config';
import { resolveImageUrl } from '../../core/services/media.util';
import { CompareKind, CompareStore } from '../../core/services/compare-store';
import { Button } from '../../shared/ui/button/button';
import { Icon, IconName } from '../../shared/ui/icon/icon';
import { Spinner } from '../../shared/ui/spinner/spinner';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { ModelLabelPipe, ProviderLabelPipe } from '../../shared/ui/display.pipes';

/**
 * Dedicated comparison workspace. Comparison is now purely a frontend
 * visualization over already-generated content — pick any two existing
 * images (or videos) and review them side by side. No generation happens here.
 */
@Component({
  selector: 'app-compare',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    DecimalPipe,
    CurrencyPipe,
    Button,
    Icon,
    Spinner,
    EmptyState,
    ProviderLabelPipe,
    ModelLabelPipe,
  ],
  templateUrl: './compare.html',
  styleUrl: './compare.scss',
})
export class Compare {
  private readonly history = inject(HistoryApiService);
  private readonly store = inject(CompareStore);

  protected readonly kind = this.store.kind;
  protected readonly selectedImageIds = this.store.selectedImageIds;
  protected readonly selectedVideoIds = this.store.selectedVideoIds;

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly images = signal<GenerationRecord[]>([]);
  protected readonly videos = signal<VideoRecord[]>([]);

  protected readonly tabs: { id: CompareKind; label: string; icon: IconName }[] = [
    { id: 'image', label: 'Images', icon: 'image' },
    { id: 'video', label: 'Videos', icon: 'video' },
  ];

  /** Selected records resolved against the fetched lists, in selection order. */
  protected readonly selectedImages = computed(() => {
    const byId = new Map(this.images().map((r) => [r.id, r]));
    return this.selectedImageIds()
      .map((id) => byId.get(id))
      .filter((r): r is GenerationRecord => !!r);
  });
  protected readonly selectedVideos = computed(() => {
    const byId = new Map(this.videos().map((r) => [r.id, r]));
    return this.selectedVideoIds()
      .map((id) => byId.get(id))
      .filter((r): r is VideoRecord => !!r);
  });

  /** How many items are selected for the active tab. */
  protected readonly selectedCount = computed(() =>
    this.kind() === 'image' ? this.selectedImageIds().length : this.selectedVideoIds().length,
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    // Load both lists up front so switching tabs is instant.
    forkJoin({
      images: this.history.getHistory(),
      videos: this.history.getVideoHistory(),
    }).subscribe({
      next: ({ images, videos }) => {
        this.images.set(images ?? []);
        this.videos.set(videos ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load your content. Is the backend running?');
        this.loading.set(false);
      },
    });
  }

  protected setKind(kind: CompareKind): void {
    this.store.setKind(kind);
  }

  protected toggleImage(id: string): void {
    this.store.toggleImage(id);
  }
  protected toggleVideo(id: string): void {
    this.store.toggleVideo(id);
  }

  protected clear(): void {
    this.kind() === 'image' ? this.store.clearImages() : this.store.clearVideos();
  }

  protected isImageSelected(id: string): boolean {
    return this.selectedImageIds().includes(id);
  }
  protected isVideoSelected(id: string): boolean {
    return this.selectedVideoIds().includes(id);
  }

  /** Selection order index of an item (0 → "A", 1 → "B"); -1 when unselected. */
  protected imageOrder(id: string): number {
    return this.selectedImageIds().indexOf(id);
  }
  protected videoOrder(id: string): number {
    return this.selectedVideoIds().indexOf(id);
  }

  /** A still-unselected item is disabled once two are already chosen. */
  protected imageDisabled(id: string): boolean {
    return this.selectedImageIds().length >= 2 && !this.isImageSelected(id);
  }
  protected videoDisabled(id: string): boolean {
    return this.selectedVideoIds().length >= 2 && !this.isVideoSelected(id);
  }

  protected tag(index: number): string {
    return String.fromCharCode(65 + index); // 0 → A, 1 → B
  }

  protected mediaUrl(url: string | null | undefined): string {
    return resolveImageUrl(url);
  }

  protected videoProviderLabel(provider: string): string {
    return VIDEO_PROVIDER_CONFIG[provider as VideoProvider]?.label ?? provider;
  }

  protected imageType(r: GenerationRecord): string {
    return r.type === 'edit' ? 'Edit' : 'Generate';
  }
  protected videoType(r: VideoRecord): string {
    return r.isEdit ? 'Edit' : 'Generate';
  }
}

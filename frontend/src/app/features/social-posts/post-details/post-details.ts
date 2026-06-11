import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { SocialPostsApiService } from '../../../core/api/social-posts-api.service';
import { PROVIDER_CONFIG } from '../../../core/api/api.config';
import {
  ContentStatus,
  KANBAN_COLUMNS,
  SocialPostItem,
} from '../../../core/models/social-post.models';
import { GenerationRecord, TextRecord } from '../../../core/models/history.models';
import { downloadImage, resolveImageUrl } from '../../../core/services/media.util';
import { ToastService } from '../../../core/services/toast.service';
import { WorkspaceStore } from '../../../core/services/workspace-store';
import { CompareStore } from '../../../core/services/compare-store';
import { Button } from '../../../shared/ui/button/button';
import { Icon } from '../../../shared/ui/icon/icon';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { ModelLabelPipe, ProviderLabelPipe } from '../../../shared/ui/display.pipes';

@Component({
  selector: 'app-post-details',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    DecimalPipe,
    CurrencyPipe,
    Button,
    Icon,
    Spinner,
    ProviderLabelPipe,
    ModelLabelPipe,
  ],
  templateUrl: './post-details.html',
  styleUrl: './post-details.scss',
})
export class PostDetails {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(SocialPostsApiService);
  private readonly toast = inject(ToastService);
  private readonly store = inject(WorkspaceStore);
  private readonly compare = inject(CompareStore);

  protected readonly statuses = KANBAN_COLUMNS;

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly item = signal<SocialPostItem | null>(null);
  protected readonly savingStatus = signal(false);

  protected readonly imageUrl = computed(() => resolveImageUrl(this.item()?.imageUrl));
  protected readonly originalUrl = computed(() => resolveImageUrl(this.item()?.originalImageUrl));
  protected readonly accent = computed(() => {
    const p = this.item()?.provider as keyof typeof PROVIDER_CONFIG;
    return PROVIDER_CONFIG[p]?.accent ?? 'var(--accent)';
  });

  protected readonly generationType = computed(() => {
    const it = this.item();
    if (!it) return '';
    if (it.type === 'text') return 'Text';
    if (it.originalImageUrl) return it.isComparisonResult ? 'Edit · Compare' : 'Edit';
    return it.isComparisonResult ? 'Compare' : 'Generate';
  });

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.fail();
      return;
    }
    this.api.getById(id).subscribe({
      next: (item) => {
        this.item.set(item);
        this.loading.set(false);
      },
      error: () => this.fail(),
    });
  }

  private fail(): void {
    this.error.set('Could not load this post.');
    this.loading.set(false);
  }

  protected back(): void {
    this.router.navigate(['/social-posts']);
  }

  protected setStatus(status: ContentStatus): void {
    const it = this.item();
    if (!it || it.status === status || this.savingStatus()) {
      return;
    }
    const previous = it.status;
    this.item.set({ ...it, status }); // optimistic
    this.savingStatus.set(true);

    this.api.updateStatus(it, status).subscribe({
      next: () => {
        this.savingStatus.set(false);
        this.toast.success('Status updated', `Moved to ${status}.`);
      },
      error: () => {
        this.item.set({ ...it, status: previous }); // revert
        this.savingStatus.set(false);
      },
    });
  }

  protected openInCreatePost(): void {
    const it = this.item();
    if (!it) return;

    if (it.type === 'text') {
      const record: TextRecord = {
        id: it.id,
        prompt: it.prompt,
        generatedText: it.generatedText ?? '',
        provider: it.provider,
        model: it.model,
        imageUrl: it.imageUrl ?? null,
        generationTimeMs: it.generationTimeMs,
        estimatedCost: it.estimatedCost,
        status: it.status,
        createdAt: it.createdAt,
      };
      this.store.loadTextRecord(record);
    } else {
      const record: GenerationRecord = {
        id: it.id,
        prompt: it.prompt,
        provider: it.provider,
        model: it.model,
        generationTimeMs: it.generationTimeMs,
        estimatedCost: it.estimatedCost,
        imageUrl: it.imageUrl ?? '',
        createdAt: it.createdAt,
        status: it.status,
        type: it.originalImageUrl ? 'edit' : 'generate',
        originalImageUrl: it.originalImageUrl,
        size: it.size,
        quality: it.quality,
      };
      this.store.loadImageRecord(record);
    }
    this.router.navigate(['/create-post']);
  }

  protected async download(): Promise<void> {
    const it = this.item();
    if (it?.imageUrl) {
      await downloadImage(it.imageUrl);
    }
  }

  /** Preload this image into the Compare workspace and open it. */
  protected compareThis(): void {
    const it = this.item();
    if (!it || it.type === 'text') return;
    this.compare.preloadImage(it.id);
    this.router.navigate(['/compare']);
  }
}

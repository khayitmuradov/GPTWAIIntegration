import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { SocialPostsApiService } from '../../../core/api/social-posts-api.service';
import { VIDEO_PROVIDER_CONFIG } from '../../../core/api/api.config';
import { VideoProvider } from '../../../core/models/video.models';
import {
  ContentStatus,
  KANBAN_COLUMNS,
  SocialPostItem,
} from '../../../core/models/social-post.models';
import { downloadImage, resolveImageUrl } from '../../../core/services/media.util';
import { CompareStore } from '../../../core/services/compare-store';
import { ToastService } from '../../../core/services/toast.service';
import { Button } from '../../../shared/ui/button/button';
import { Icon } from '../../../shared/ui/icon/icon';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/** Dedicated video metadata/details page — mirrors PostDetails but with a player. */
@Component({
  selector: 'app-video-details',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe, CurrencyPipe, Button, Icon, Spinner],
  templateUrl: './video-details.html',
  styleUrl: '../post-details/post-details.scss',
})
export class VideoDetails {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(SocialPostsApiService);
  private readonly toast = inject(ToastService);
  private readonly compare = inject(CompareStore);

  protected readonly statuses = KANBAN_COLUMNS;

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly item = signal<SocialPostItem | null>(null);
  protected readonly savingStatus = signal(false);

  protected readonly videoUrl = computed(() => resolveImageUrl(this.item()?.videoUrl));

  protected readonly providerLabel = computed(() => {
    const p = this.item()?.provider as VideoProvider | undefined;
    return (p && VIDEO_PROVIDER_CONFIG[p]?.label) || this.item()?.provider || '';
  });

  /** Generate / Compare / Edit / Edit Compare from the edit + comparison flags. */
  protected readonly generationType = computed(() => {
    const it = this.item();
    if (!it) return '';
    if (it.isEdit) return it.isComparisonResult ? 'Edit Compare' : 'Edit';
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
    this.error.set('Could not load this video.');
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

  protected async download(): Promise<void> {
    const it = this.item();
    if (it?.videoUrl) {
      await downloadImage(it.videoUrl);
    }
  }

  /** Preload this video into the Compare workspace and open it. */
  protected compareThis(): void {
    const it = this.item();
    if (!it) return;
    this.compare.preloadVideo(it.id);
    this.router.navigate(['/compare']);
  }
}

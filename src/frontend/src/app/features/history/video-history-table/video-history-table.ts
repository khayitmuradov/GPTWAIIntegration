import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { VideoRecord } from '../../../core/models/history.models';
import { resolveImageUrl } from '../../../core/services/media.util';
import { VIDEO_PROVIDER_CONFIG } from '../../../core/api/api.config';
import { VideoProvider } from '../../../core/models/video.models';
import { Badge } from '../../../shared/ui/badge/badge';

interface VideoRow extends VideoRecord {
  src: string;
  typeLabel: string;
  providerLabel: string;
  accent: string;
  timeLabel: string;
  costLabel: string;
}

/** Reusable, presentational video-history table (shares the image table's styles). */
@Component({
  selector: 'app-video-history-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, Badge],
  templateUrl: './video-history-table.html',
  styleUrl: '../history-table/history-table.scss',
})
export class VideoHistoryTable {
  readonly records = input.required<VideoRecord[]>();
  readonly rowClick = output<VideoRecord>();

  protected readonly rows = computed<VideoRow[]>(() =>
    this.records().map((r) => {
      const provider = r.provider as VideoProvider;
      return {
        ...r,
        src: resolveImageUrl(r.publicUrl),
        typeLabel: this.typeFor(r),
        providerLabel: VIDEO_PROVIDER_CONFIG[provider]?.label ?? r.provider,
        accent: VIDEO_PROVIDER_CONFIG[provider]?.accent ?? 'var(--accent)',
        timeLabel: this.formatTime(r.generationTimeMs),
        costLabel: this.formatCost(r.estimatedCost),
      };
    }),
  );

  /** Generate / Compare / Edit / Edit Compare from the edit + comparison flags. */
  private typeFor(r: VideoRecord): string {
    if (r.isEdit) return r.isComparisonResult ? 'Edit Compare' : 'Edit';
    return r.isComparisonResult ? 'Compare' : 'Generate';
  }

  private formatTime(ms: number): string {
    if (!ms || ms < 0) return '—';
    return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms)}ms`;
  }

  private formatCost(cost: number): string {
    if (cost == null) return '—';
    return `$${cost.toFixed(4)}`;
  }
}

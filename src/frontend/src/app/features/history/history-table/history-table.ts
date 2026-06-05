import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { GenerationRecord } from '../../../core/models/history.models';
import { resolveImageUrl } from '../../../core/services/media.util';
import { PROVIDER_CONFIG } from '../../../core/api/api.config';
import { Badge } from '../../../shared/ui/badge/badge';
import { Icon } from '../../../shared/ui/icon/icon';
import { ModelLabelPipe, ProviderLabelPipe } from '../../../shared/ui/display.pipes';

interface HistoryRow extends GenerationRecord {
  thumb: string;
  originalThumb: string | null;
  isEdit: boolean;
  accent: string;
  timeLabel: string;
  costLabel: string;
}

/** Reusable, presentational generation-history table. */
@Component({
  selector: 'app-history-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, Badge, Icon, ProviderLabelPipe, ModelLabelPipe],
  templateUrl: './history-table.html',
  styleUrl: './history-table.scss',
})
export class HistoryTable {
  readonly records = input.required<GenerationRecord[]>();
  readonly rowClick = output<GenerationRecord>();

  protected readonly rows = computed<HistoryRow[]>(() =>
    this.records().map((r) => {
      const provider = r.provider as keyof typeof PROVIDER_CONFIG;
      return {
        ...r,
        thumb: resolveImageUrl(r.imageUrl),
        originalThumb: r.originalImageUrl ? resolveImageUrl(r.originalImageUrl) : null,
        isEdit: r.type === 'edit',
        accent: PROVIDER_CONFIG[provider]?.accent ?? 'var(--accent)',
        timeLabel: this.formatTime(r.generationTimeMs),
        costLabel: this.formatCost(r.estimatedCost),
      };
    }),
  );

  private formatTime(ms: number): string {
    if (!ms || ms < 0) return '—';
    return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms)}ms`;
  }

  private formatCost(cost: number): string {
    if (cost == null) return '—';
    return `$${cost.toFixed(4)}`;
  }
}

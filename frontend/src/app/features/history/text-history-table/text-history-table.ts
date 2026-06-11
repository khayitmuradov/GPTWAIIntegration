import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TextRecord } from '../../../core/models/history.models';
import { resolveImageUrl } from '../../../core/services/media.util';
import { Badge, BadgeTone } from '../../../shared/ui/badge/badge';
import { ProviderLabelPipe } from '../../../shared/ui/display.pipes';

interface TextRow extends TextRecord {
  timeLabel: string;
  costLabel: string;
  statusTone: BadgeTone;
  /** Resolved thumbnail URL of the optional source image (undefined for text-only). */
  thumb?: string;
}

/** Reusable, presentational table for persisted text generations. */
@Component({
  selector: 'app-text-history-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, Badge, ProviderLabelPipe],
  templateUrl: './text-history-table.html',
  styleUrl: './text-history-table.scss',
})
export class TextHistoryTable {
  readonly records = input.required<TextRecord[]>();
  readonly rowClick = output<TextRecord>();

  protected readonly rows = computed<TextRow[]>(() =>
    this.records().map((r) => ({
      ...r,
      timeLabel: this.formatTime(r.generationTimeMs),
      costLabel: this.formatCost(r.estimatedCost),
      statusTone: this.toneFor(r.status),
      thumb: r.imageUrl ? resolveImageUrl(r.imageUrl) : undefined,
    })),
  );

  private toneFor(status: string | undefined): BadgeTone {
    switch (status) {
      case 'Approved':
        return 'success';
      case 'Published':
        return 'brand';
      case 'PendingApproval':
        return 'warning';
      default:
        return 'neutral';
    }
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

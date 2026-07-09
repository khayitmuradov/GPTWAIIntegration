import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';
import { BestStrengthResult } from '../../../core/models/best-strength.models';

/**
 * "Best Strength" preview: the company's strongest statement, its score, and the
 * AI-written celebratory post copy. Styled to match SocialPreviewCard. Presentational —
 * all values come from the result input; the store owns the request.
 */
@Component({
  selector: 'app-best-strength-preview-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, Button],
  templateUrl: './best-strength-preview-panel.html',
  styleUrl: './best-strength-preview-panel.scss',
})
export class BestStrengthPreviewPanel {
  readonly result = input.required<BestStrengthResult>();
  /** Company name (also drives the avatar initial). */
  readonly companyName = input.required<string>();
  /** Certification label placeholder, e.g. "Certified · 2026". */
  readonly certification = input<string>('');
  /** Benchmark name this result is measured against (optional). */
  readonly benchmarkLabel = input<string>('');

  /** Return to the invitation card. */
  readonly dismiss = output<void>();

  protected readonly initial = computed(() => (this.companyName().trim()[0] ?? '').toUpperCase());
  protected readonly score = computed(() => `${this.result().clientPct}%`);
}

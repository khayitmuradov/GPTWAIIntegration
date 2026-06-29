import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Card } from '../../../shared/ui/card/card';
import { ScoreBar } from '../score-bar/score-bar';

/**
 * A single Trust Index highlight: statement title, company score, supporting
 * comparison text, and a score-comparison bar. Renders only from its inputs.
 */
@Component({
  selector: 'app-insight-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, ScoreBar],
  templateUrl: './insight-card.html',
  styleUrl: './insight-card.scss',
})
export class InsightCard {
  /** Statement title, e.g. "Psychological Safety". */
  readonly title = input.required<string>();
  /** Company score (0–100), shown as the headline percentage. */
  readonly companyScore = input.required<number>();
  /** Benchmark/sector score (0–100), drawn on the bar. */
  readonly benchmarkScore = input.required<number>();
  /** Supporting comparison line, e.g. "+12pp above sector average". */
  readonly comparison = input<string>('');
  /** Accent colour for the score bar (optional). */
  readonly color = input<string>('');
}

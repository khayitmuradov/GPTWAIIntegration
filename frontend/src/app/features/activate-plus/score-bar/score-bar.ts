import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Reusable comparison bar: a company-score fill with a benchmark marker.
 * Purely presentational — renders only from its inputs (0–100 values).
 */
@Component({
  selector: 'app-score-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './score-bar.html',
  styleUrl: './score-bar.scss',
})
export class ScoreBar {
  /** Company score (0–100) — drawn as the filled portion. */
  readonly companyScore = input.required<number>();
  /** Benchmark/sector score (0–100) — drawn as a vertical marker. */
  readonly benchmarkScore = input.required<number>();
  /** Fill colour (any CSS colour); defaults to the brand accent. */
  readonly color = input<string>('');

  protected readonly fill = computed(() => ScoreBar.clamp(this.companyScore()));
  protected readonly marker = computed(() => ScoreBar.clamp(this.benchmarkScore()));

  /** Keep widths within the track regardless of input values (presentation only). */
  private static clamp(value: number): number {
    return Math.max(0, Math.min(100, value));
  }
}

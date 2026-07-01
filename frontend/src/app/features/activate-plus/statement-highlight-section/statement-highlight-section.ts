import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { StatementScore } from '../calculation/statement-score-builder';
import { DeltaTone, deltaTone, formatDelta } from './delta-format';

/**
 * One statement-highlight section: a heading plus a ranked list of statements
 * (already ordered by the builder). Presentational only — renders its own list
 * and delegates delta formatting to the shared helper.
 */
@Component({
  selector: 'app-statement-highlight-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './statement-highlight-section.html',
  styleUrl: './statement-highlight-section.scss',
})
export class StatementHighlightSection {
  readonly title = input.required<string>();
  /** Statements for THIS section only, in the builder's order (not re-sorted). */
  readonly statements = input.required<StatementScore[]>();

  protected deltaText(delta: number): string {
    return formatDelta(delta);
  }

  protected tone(delta: number): DeltaTone {
    return deltaTone(delta);
  }
}

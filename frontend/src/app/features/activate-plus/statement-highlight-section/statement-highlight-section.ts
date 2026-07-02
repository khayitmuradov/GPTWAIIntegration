import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Card } from '../../../shared/ui/card/card';
import { ScoreBar } from '../score-bar/score-bar';
import { StatementScore } from '../calculation/statement-score-builder';
import { formatDelta } from './delta-format';

/**
 * One statement-highlight section: a heading plus a grid of statement cards
 * (already ordered by the builder). Uses the same card + score-bar surface as
 * the Dimension cards so Top statements / Gaps match the Dimensions layout.
 * Presentational only.
 */
@Component({
  selector: 'app-statement-highlight-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, ScoreBar],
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
}

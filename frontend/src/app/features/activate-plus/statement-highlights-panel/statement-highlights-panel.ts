import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { StatementHighlights } from '../calculation/statement-highlight-builder';
import { StatementHighlightSection } from '../statement-highlight-section/statement-highlight-section';

/**
 * Presentational panel that renders the three statement-highlight sections from
 * the pre-computed StatementHighlights (built in Phase 10.3). Each section
 * receives only its own list; ordering is the builder's — never re-sorted here.
 */
@Component({
  selector: 'app-statement-highlights-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StatementHighlightSection],
  templateUrl: './statement-highlights-panel.html',
  styleUrl: './statement-highlights-panel.scss',
})
export class StatementHighlightsPanel {
  readonly highlights = input.required<StatementHighlights>();
}

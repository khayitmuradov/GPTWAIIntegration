import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon } from '../../../shared/ui/icon/icon';

/**
 * A single suggested-post row: a colour indicator + title, plus a check when
 * selected. Presentational only — no click handling or events.
 */
@Component({
  selector: 'app-suggestion-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  templateUrl: './suggestion-item.html',
  styleUrl: './suggestion-item.scss',
})
export class SuggestionItem {
  /** Recommendation title. */
  readonly title = input.required<string>();
  /** Indicator colour (any CSS colour); defaults to the brand accent. */
  readonly color = input<string>('');
  /** Optional selected styling. */
  readonly selected = input<boolean>(false);
}

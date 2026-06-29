import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Card } from '../../../shared/ui/card/card';

/**
 * Container shown below the insight cards. Renders a section title and projects
 * its suggestion items (passed in by the parent). Presentational only.
 */
@Component({
  selector: 'app-suggested-posts-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card],
  templateUrl: './suggested-posts-section.html',
  styleUrl: './suggested-posts-section.scss',
})
export class SuggestedPostsSection {
  /** Section heading. */
  readonly title = input<string>('Suggested posts based on your data');
}

import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Card } from '../../../shared/ui/card/card';
import { HashtagChip } from '../hashtag-chip/hashtag-chip';

/**
 * Generated post body: paragraph text + individually rendered hashtags.
 * Renders only from inputs (wraps the shared Card surface).
 */
@Component({
  selector: 'app-generated-post-content',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, HashtagChip],
  templateUrl: './generated-post-content.html',
  styleUrl: './generated-post-content.scss',
})
export class GeneratedPostContent {
  /** Post paragraph text. */
  readonly text = input.required<string>();
  /** Hashtags, rendered one chip each. */
  readonly hashtags = input.required<string[]>();
}

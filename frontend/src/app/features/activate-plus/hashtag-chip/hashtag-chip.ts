import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A single hashtag pill. Presentational — renders only its `text` input. */
@Component({
  selector: 'app-hashtag-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hashtag-chip.html',
  styleUrl: './hashtag-chip.scss',
})
export class HashtagChip {
  /** Hashtag text (include the leading "#" in the value). */
  readonly text = input.required<string>();
}

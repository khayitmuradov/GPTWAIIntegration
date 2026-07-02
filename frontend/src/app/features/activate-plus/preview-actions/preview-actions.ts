import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { Button } from '../../../shared/ui/button/button';
import { Icon } from '../../../shared/ui/icon/icon';

/**
 * Action bar: a single "Create Content" button that hands the selected
 * suggestion off to Create Post.
 */
@Component({
  selector: 'app-preview-actions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button, Icon],
  templateUrl: './preview-actions.html',
  styleUrl: './preview-actions.scss',
})
export class PreviewActions {
  /** Emitted when the user clicks "Create Content"; bubbles up to launch Create Post. */
  readonly create = output<void>();
}

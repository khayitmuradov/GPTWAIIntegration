import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Badge } from '../../../shared/ui/badge/badge';
import { Button } from '../../../shared/ui/button/button';
import { Icon } from '../../../shared/ui/icon/icon';

/**
 * Action bar: a status badge, a (still-placeholder) Edit button, and a working
 * "Create Content" button that hands the selected suggestion off to Create Post.
 */
@Component({
  selector: 'app-preview-actions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Badge, Button, Icon],
  templateUrl: './preview-actions.html',
  styleUrl: './preview-actions.scss',
})
export class PreviewActions {
  /** Status badge label. */
  readonly statusLabel = input<string>('Pending Approval');
  /** Emitted when the user clicks "Create Content"; bubbles up to launch Create Post. */
  readonly create = output<void>();
}

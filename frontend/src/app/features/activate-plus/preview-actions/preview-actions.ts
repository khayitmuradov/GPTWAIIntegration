import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Badge } from '../../../shared/ui/badge/badge';
import { Button } from '../../../shared/ui/button/button';
import { Icon } from '../../../shared/ui/icon/icon';

/**
 * Action bar placeholder: a status badge plus Edit / Send-for-Approval buttons.
 * Phase 2.2 — buttons are disabled (visual only); no click handling or events.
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
}

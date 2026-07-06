import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { Button } from '../../../shared/ui/button/button';
import { Icon } from '../../../shared/ui/icon/icon';

/**
 * Action bar for the selected suggestion: "Create Prompt" (starts the AI
 * prompt-generation flow) and "Create Content" (hands the suggestion off to
 * Create Post). Presentational — it only emits; the page owns both flows.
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
  /** Emitted when the user clicks "Create Prompt"; bubbles up to start prompt generation. */
  readonly createPrompt = output<void>();
}

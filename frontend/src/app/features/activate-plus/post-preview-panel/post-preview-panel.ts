import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { PreviewActions } from '../preview-actions/preview-actions';

/**
 * Right-column actions panel. Presents the prompt-generation entry points for
 * the selected suggestion ("Create Prompt" / "Create Content"). Holds no data of
 * its own; the page owns both flows.
 */
@Component({
  selector: 'app-post-preview-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PreviewActions],
  templateUrl: './post-preview-panel.html',
  styleUrl: './post-preview-panel.scss',
})
export class PostPreviewPanel {
  /** Bubbles the "Create Content" click up to the page (which seeds + navigates). */
  readonly create = output<void>();
  /** Bubbles the "Create Prompt" click up to the page (which starts prompt generation). */
  readonly createPrompt = output<void>();
}

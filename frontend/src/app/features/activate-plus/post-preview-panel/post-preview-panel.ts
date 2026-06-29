import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SocialPreviewCard } from '../social-preview-card/social-preview-card';
import { GeneratedPostContent } from '../generated-post-content/generated-post-content';
import { PreviewActions } from '../preview-actions/preview-actions';
import { SuggestedPost } from '../activate-plus.data';

/**
 * Right-column panel. Stateless/presentational — renders the preview for the
 * `post` it is given (the page passes the currently selected suggestion).
 */
@Component({
  selector: 'app-post-preview-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SocialPreviewCard, GeneratedPostContent, PreviewActions],
  templateUrl: './post-preview-panel.html',
  styleUrl: './post-preview-panel.scss',
})
export class PostPreviewPanel {
  /** The suggestion to preview. */
  readonly post = input.required<SuggestedPost>();
}

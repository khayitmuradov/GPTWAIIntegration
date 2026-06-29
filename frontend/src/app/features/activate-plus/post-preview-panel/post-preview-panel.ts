import { ChangeDetectionStrategy, Component } from '@angular/core';
import { SocialPreviewCard } from '../social-preview-card/social-preview-card';
import { GeneratedPostContent } from '../generated-post-content/generated-post-content';
import { PreviewActions } from '../preview-actions/preview-actions';

/**
 * Right-column panel composing the generated-post preview: social image card +
 * post content + action bar. Phase 2.2 supplies placeholder values directly in
 * the template to demonstrate layout — no data, services, or business logic.
 */
@Component({
  selector: 'app-post-preview-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SocialPreviewCard, GeneratedPostContent, PreviewActions],
  templateUrl: './post-preview-panel.html',
  styleUrl: './post-preview-panel.scss',
})
export class PostPreviewPanel {}

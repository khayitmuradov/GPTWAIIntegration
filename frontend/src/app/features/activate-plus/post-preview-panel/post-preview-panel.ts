import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { SocialPreviewCard } from '../social-preview-card/social-preview-card';
import { GeneratedPostContent } from '../generated-post-content/generated-post-content';
import { PreviewActions } from '../preview-actions/preview-actions';
import { CompanyProfile, GeneratedPreview } from '../activate-plus.models';

/**
 * Right-column presentational container. Renders the preview for the company +
 * generated content it is given. Holds no data of its own.
 */
@Component({
  selector: 'app-post-preview-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SocialPreviewCard, GeneratedPostContent, PreviewActions],
  templateUrl: './post-preview-panel.html',
  styleUrl: './post-preview-panel.scss',
})
export class PostPreviewPanel {
  /** Company/brand context for the preview. */
  readonly company = input.required<CompanyProfile>();
  /** Generated content to preview. */
  readonly preview = input.required<GeneratedPreview>();
  /** Benchmark name shown on the social card (optional; empty in placeholder mode). */
  readonly benchmarkLabel = input<string>('');
  /** Bubbles the "Create Content" click up to the page (which seeds + navigates). */
  readonly create = output<void>();
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Card } from '../../../shared/ui/card/card';

/**
 * Right-column panel. Will host the generated post preview and approval
 * actions. Phase 1: placeholder surface only.
 */
@Component({
  selector: 'app-post-preview-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card],
  templateUrl: './post-preview-panel.html',
  styleUrl: './post-preview-panel.scss',
})
export class PostPreviewPanel {}

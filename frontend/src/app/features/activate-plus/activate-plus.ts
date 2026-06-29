import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ActivatePlusHeader } from './activate-plus-header/activate-plus-header';
import { TrustIndexPanel } from './trust-index-panel/trust-index-panel';
import { PostPreviewPanel } from './post-preview-panel/post-preview-panel';

/**
 * Activate+ — turns Trust Index results into employer-branding content.
 * Phase 1: layout skeleton only (header + two placeholder panels). No data,
 * API, or generation logic yet.
 */
@Component({
  selector: 'app-activate-plus',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ActivatePlusHeader, TrustIndexPanel, PostPreviewPanel],
  templateUrl: './activate-plus.html',
  styleUrl: './activate-plus.scss',
})
export class ActivatePlus {}

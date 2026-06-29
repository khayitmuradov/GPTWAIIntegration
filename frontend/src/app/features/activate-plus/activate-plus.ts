import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { ActivatePlusHeader } from './activate-plus-header/activate-plus-header';
import { TrustIndexPanel } from './trust-index-panel/trust-index-panel';
import { PostPreviewPanel } from './post-preview-panel/post-preview-panel';
import { ActivatePlusViewModel } from './activate-plus.models';
import { ACTIVATE_PLUS_SUGGESTIONS, createActivatePlusViewModel } from './activate-plus.data';

/**
 * Activate+ — turns Trust Index results into employer-branding content.
 * Owns the page view model (data + current selection) and passes typed slices
 * down to presentational panels. Prototype: data is local; no services/API.
 */
@Component({
  selector: 'app-activate-plus',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ActivatePlusHeader, TrustIndexPanel, PostPreviewPanel],
  templateUrl: './activate-plus.html',
  styleUrl: './activate-plus.scss',
})
export class ActivatePlus {
  /** Currently selected suggestion (defaults to the first). */
  private readonly selectedId = signal(ACTIVATE_PLUS_SUGGESTIONS[0].id);

  /** Single view model the template binds to. Recomputes when the selection changes. */
  protected readonly vm = computed<ActivatePlusViewModel>(() =>
    createActivatePlusViewModel(this.selectedId()),
  );

  protected select(id: string): void {
    this.selectedId.set(id);
  }
}

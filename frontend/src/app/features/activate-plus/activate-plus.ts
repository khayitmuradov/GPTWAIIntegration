import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ActivatePlusHeader } from './activate-plus-header/activate-plus-header';
import { TrustIndexPanel } from './trust-index-panel/trust-index-panel';
import { PostPreviewPanel } from './post-preview-panel/post-preview-panel';
import { ActivatePlusViewModel } from './activate-plus.models';
import { ACTIVATE_PLUS_SUGGESTIONS, createActivatePlusViewModel } from './activate-plus.data';
import { buildActivatePlusBrief } from './activate-plus.brief';
import { WorkspaceStore } from '../../core/services/workspace-store';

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
  private readonly store = inject(WorkspaceStore);
  private readonly router = inject(Router);

  /** Currently selected suggestion (defaults to the first). */
  private readonly selectedId = signal(ACTIVATE_PLUS_SUGGESTIONS[0].id);

  /** Single view model the template binds to. Recomputes when the selection changes. */
  protected readonly vm = computed<ActivatePlusViewModel>(() =>
    createActivatePlusViewModel(this.selectedId()),
  );

  protected select(id: string): void {
    this.selectedId.set(id);
  }

  /**
   * "Create Content" — hand the selected suggestion to Create Post. Seeds the
   * shared WorkspaceStore (prompt pre-filled, type defaulted to text) then
   * navigates programmatically so the seeded state survives (the sidebar's
   * reset() only fires on a direct sidebar click, which this bypasses).
   * Activate+ orchestrates; Create Post still owns all generation.
   */
  protected createContent(): void {
    const { selectedSuggestion, company, insights } = this.vm();
    // Resolve the Trust Insight this suggestion celebrates (fall back to the first).
    const insight =
      insights.find((i) => i.id === selectedSuggestion.insightId) ?? insights[0];
    const prompt = buildActivatePlusBrief(company, insight, selectedSuggestion);
    this.store.loadFromActivatePlus({ prompt, contentType: 'text' });
    this.router.navigate(['/create-post']);
  }
}

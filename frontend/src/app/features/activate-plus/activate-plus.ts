import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TrustIndexPanel } from './trust-index-panel/trust-index-panel';
import { PostPreviewPanel } from './post-preview-panel/post-preview-panel';
import { PromptFlowPanel } from './prompt-flow-panel/prompt-flow-panel';
import { ImportDataPanel } from './import-data-panel/import-data-panel';
import { BrandProfilePanel } from './brand-profile-panel/brand-profile-panel';
import { ActivatePlusStore } from './activate-plus.store';
import { WorkspaceStore } from '../../core/services/workspace-store';

/**
 * Activate+ — turns Trust Index results into employer-branding content.
 *
 * Thin view shell: all page state lives in the root-provided {@link ActivatePlusStore}
 * (so it survives navigation), and this component only binds the template to the
 * store and owns the hand-off into Create Post. Presentational panels below still
 * receive typed slices from the store's view model.
 */
@Component({
  selector: 'app-activate-plus',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TrustIndexPanel, PostPreviewPanel, PromptFlowPanel, ImportDataPanel, BrandProfilePanel],
  templateUrl: './activate-plus.html',
  styleUrl: './activate-plus.scss',
})
export class ActivatePlus {
  private readonly workspace = inject(WorkspaceStore);
  private readonly router = inject(Router);
  /** Source of truth for all Activate+ state; an app singleton, so it persists across routes. */
  protected readonly store = inject(ActivatePlusStore);

  /**
   * "Create Content" — hand the selected suggestion to Create Post using the
   * deterministic Activate+ brief. Behaviour unchanged.
   */
  protected createContent(): void {
    this.seedCreatePost(this.store.buildBrief());
  }

  /**
   * "Create Post" — hand the AI-generated prompt (from the questionnaire) to
   * Create Post instead of the deterministic brief. No-op until a prompt exists.
   */
  protected createPost(): void {
    const prompt = this.store.generatedPrompt();
    if (prompt) {
      this.seedCreatePost(prompt);
    }
  }

  /**
   * Seed Create Post with a prompt and navigate there. Shared by both flows so
   * the WorkspaceStore + navigation pattern lives in one place (no duplication).
   * Navigating programmatically keeps the seeded state (the sidebar's reset()
   * only fires on a direct sidebar click, which this bypasses). Activate+
   * orchestrates; Create Post still owns all generation.
   */
  private seedCreatePost(prompt: string): void {
    this.workspace.loadFromActivatePlus({ prompt, contentType: 'text' });
    this.router.navigate(['/create-post']);
  }
}

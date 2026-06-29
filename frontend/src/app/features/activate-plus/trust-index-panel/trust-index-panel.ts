import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { InsightCard } from '../insight-card/insight-card';
import { SuggestedPostsSection } from '../suggested-posts-section/suggested-posts-section';
import { SuggestionItem } from '../suggestion-item/suggestion-item';
import { SUGGESTED_POSTS, SuggestedPost, TRUST_INSIGHTS, TrustInsight } from '../activate-plus.data';

/**
 * Left-column container. Owns the prototype's local placeholder data and tracks
 * the selected suggestion. Exposes `selectedPost` so the page can drive the
 * preview panel. The reusable child components stay stateless/presentational.
 */
@Component({
  selector: 'app-trust-index-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InsightCard, SuggestedPostsSection, SuggestionItem],
  templateUrl: './trust-index-panel.html',
  styleUrl: './trust-index-panel.scss',
})
export class TrustIndexPanel {
  protected readonly insights: TrustInsight[] = TRUST_INSIGHTS;
  protected readonly suggestions: SuggestedPost[] = SUGGESTED_POSTS;

  /** Currently selected suggestion id (defaults to the first). */
  private readonly selectedId = signal(SUGGESTED_POSTS[0].id);

  /** The selected suggestion — read by the page to drive the preview panel. */
  readonly selectedPost = computed<SuggestedPost>(
    () => this.suggestions.find((s) => s.id === this.selectedId()) ?? this.suggestions[0],
  );

  protected isSelected(id: string): boolean {
    return this.selectedId() === id;
  }

  protected select(id: string): void {
    this.selectedId.set(id);
  }
}

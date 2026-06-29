import { ChangeDetectionStrategy, Component } from '@angular/core';
import { InsightCard } from '../insight-card/insight-card';
import { SuggestedPostsSection } from '../suggested-posts-section/suggested-posts-section';
import { SuggestionItem } from '../suggestion-item/suggestion-item';

/**
 * Left-column panel composing the Trust Index UI: insight cards + a suggested-
 * posts section. Phase 2.1 supplies placeholder values directly in the template
 * to demonstrate layout — no data, services, or business logic.
 */
@Component({
  selector: 'app-trust-index-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InsightCard, SuggestedPostsSection, SuggestionItem],
  templateUrl: './trust-index-panel.html',
  styleUrl: './trust-index-panel.scss',
})
export class TrustIndexPanel {}

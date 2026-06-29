import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { InsightCard } from '../insight-card/insight-card';
import { SuggestedPostsSection } from '../suggested-posts-section/suggested-posts-section';
import { SuggestionItem } from '../suggestion-item/suggestion-item';
import { SuggestedPost, TrustInsight } from '../activate-plus.models';

/**
 * Left-column presentational container: renders Trust Index insights and a
 * selectable suggestion list from its inputs, and emits the chosen suggestion
 * id. Holds no data of its own — the page owns the view model.
 */
@Component({
  selector: 'app-trust-index-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InsightCard, SuggestedPostsSection, SuggestionItem],
  templateUrl: './trust-index-panel.html',
  styleUrl: './trust-index-panel.scss',
})
export class TrustIndexPanel {
  readonly insights = input.required<TrustInsight[]>();
  readonly suggestions = input.required<SuggestedPost[]>();
  readonly selectedId = input.required<string>();
  readonly selectSuggestion = output<string>();

  /** Insight id → accent colour, so a suggestion's indicator matches its insight. */
  private readonly colorByInsight = computed(
    () => new Map(this.insights().map((i) => [i.id, i.color])),
  );

  protected colorFor(insightId: string): string {
    return this.colorByInsight().get(insightId) ?? '';
  }

  protected isSelected(id: string): boolean {
    return this.selectedId() === id;
  }

  protected select(id: string): void {
    this.selectSuggestion.emit(id);
  }
}

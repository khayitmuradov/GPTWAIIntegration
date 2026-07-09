import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { InsightCard } from '../insight-card/insight-card';
import { SuggestedPostsSection } from '../suggested-posts-section/suggested-posts-section';
import { SuggestionItem } from '../suggestion-item/suggestion-item';
import { StatementHighlightSection } from '../statement-highlight-section/statement-highlight-section';
import { StatementHighlights } from '../calculation/statement-highlight-builder';
import { SuggestedPost, TrustInsight } from '../activate-plus.models';

/** Which results view is active. */
type ResultsTab = 'dimensions' | 'top' | 'gaps';

/** The 5 core GPTW dimensions (shown when present; otherwise all insights). */
const CORE_DIMENSIONS = ['Credibility', 'Respect', 'Fairness', 'Pride', 'Camaraderie'];


/**
 * Left-column results panel: a header, a Dimensions / Top statements / Gaps
 * tab switch, a selectable suggestion list, and a source note. Presentational —
 * the page owns the view model and all numbers; this only lays them out.
 */
@Component({
  selector: 'app-trust-index-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InsightCard, SuggestedPostsSection, SuggestionItem, StatementHighlightSection],
  templateUrl: './trust-index-panel.html',
  styleUrl: './trust-index-panel.scss',
})
export class TrustIndexPanel {
  readonly insights = input.required<TrustInsight[]>();
  readonly suggestions = input.required<SuggestedPost[]>();
  /** Suggestion id → its parent dimension's accent colour (resolved by the page). */
  readonly suggestionAccents = input<Record<string, string>>({});
  readonly selectedId = input.required<string>();
  /** Statement highlights from imported data (drive the Top statements / Gaps tabs). */
  readonly highlights = input<StatementHighlights | null>(null);
  /** Header context. */
  readonly companyName = input<string>('');
  readonly respondentCount = input<number | null>(null);
  /** Source note shown at the bottom (empty → hidden). */
  readonly sourceNote = input<string>('');
  readonly selectSuggestion = output<string>();

  protected readonly tab = signal<ResultsTab>('dimensions');

  /** The 5 core GPTW dimensions when they're present, else all insights. */
  protected readonly dimensions = computed(() => {
    const core = this.insights().filter((i) => CORE_DIMENSIONS.includes(i.title));
    return core.length >= 2 ? core : this.insights();
  });


  protected isSelected(id: string): boolean {
    return this.selectedId() === id;
  }

  protected select(id: string): void {
    this.selectSuggestion.emit(id);
  }

  protected setTab(tab: ResultsTab): void {
    this.tab.set(tab);
  }

  /**
   * Accent colour for a suggestion: the EXACT colour of the parent Trust Index
   * dimension it was produced from (resolved by the page from the source statement's
   * Focus Area → `insight.color`). Falls back to the first dimension's colour so a
   * suggestion is never grey.
   */
  protected suggestionColor(post: SuggestedPost): string {
    return (
      this.suggestionAccents()[post.id] ?? this.insights()[0]?.color ?? 'var(--accent)'
    );
  }
}

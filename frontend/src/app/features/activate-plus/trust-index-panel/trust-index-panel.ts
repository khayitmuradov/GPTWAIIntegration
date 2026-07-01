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

/** Accent palette for the suggestion indicators (cycled by order). */
const SUGGESTION_COLORS = ['#17926a', '#2f6fed', '#f5a524', '#8b5cf6', '#0ea5e9', '#ff1628'];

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

  /** Cycling indicator colour for a suggestion by its list position. */
  protected suggestionColor(index: number): string {
    return SUGGESTION_COLORS[index % SUGGESTION_COLORS.length];
  }
}

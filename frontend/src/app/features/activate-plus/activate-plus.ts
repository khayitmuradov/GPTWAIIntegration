import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ActivatePlusHeader } from './activate-plus-header/activate-plus-header';
import { TrustIndexPanel } from './trust-index-panel/trust-index-panel';
import { PostPreviewPanel } from './post-preview-panel/post-preview-panel';
import {
  ImportDataPanel,
  WorkbookSelection,
} from './import-data-panel/import-data-panel';
import { ActivatePlusViewModel, SuggestedPost, TrustInsight } from './activate-plus.models';
import { ACTIVATE_PLUS_SUGGESTIONS, createActivatePlusViewModel } from './activate-plus.data';
import { buildActivatePlusBrief } from './activate-plus.brief';
import { buildSuggestedPosts } from './suggestions/suggested-post-builder';
import { ActivatePlusImportService } from './import/activate-plus-import.service';
import { calculateTrustInsights } from './calculation/activate-plus-calculator';
import { WorkbookValidationError } from './import/workbook-validation';
import {
  ParsedBenchmarkWorkbook,
  ParsedTrustIndexWorkbook,
} from './import/workbook.models';
import { WorkspaceStore } from '../../core/services/workspace-store';
import { ToastService } from '../../core/services/toast.service';
import { Button } from '../../shared/ui/button/button';
import { Icon } from '../../shared/ui/icon/icon';

/**
 * Activate+ — turns Trust Index results into employer-branding content.
 * Owns the page view model (data + current selection) and passes typed slices
 * down to presentational panels. Prototype: data is local; no services/API.
 */
@Component({
  selector: 'app-activate-plus',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ActivatePlusHeader, TrustIndexPanel, PostPreviewPanel, ImportDataPanel, Button, Icon],
  templateUrl: './activate-plus.html',
  styleUrl: './activate-plus.scss',
})
export class ActivatePlus {
  private readonly store = inject(WorkspaceStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly importService = inject(ActivatePlusImportService);

  /** Currently selected suggestion (defaults to the first). */
  private readonly selectedId = signal(ACTIVATE_PLUS_SUGGESTIONS[0].id);

  // ----- Import Data flow (Phase 7.2: read + structurally validate workbooks) -----
  /** Whether the Import Data panel is open. */
  protected readonly importOpen = signal(false);
  /** Selected workbooks, held in memory only. */
  protected readonly trustIndexFile = signal<File | null>(null);
  protected readonly benchmarkFile = signal<File | null>(null);
  /** True while parsing/validating. */
  protected readonly parsing = signal(false);
  /** Parsed workbook objects, exposed for later phases (NOT yet used by the cards). */
  protected readonly trustIndexWorkbook = signal<ParsedTrustIndexWorkbook | null>(null);
  protected readonly benchmarkWorkbook = signal<ParsedBenchmarkWorkbook | null>(null);
  /** Both workbooks parsed successfully. */
  protected readonly imported = computed(
    () => !!this.trustIndexWorkbook() && !!this.benchmarkWorkbook(),
  );

  /**
   * Trust Insights calculated from imported workbooks, or null when none have
   * been imported (or calculation produced nothing / failed). Computed once at
   * import time — kept here so the `vm` computed stays pure (no side effects).
   */
  protected readonly calculatedInsights = signal<TrustInsight[] | null>(null);

  /**
   * Suggested posts generated from the calculated insights, or null when none
   * exist (→ placeholder). Pure derivation — safe inside a computed (no side
   * effects). Non-null only when calculatedInsights is non-empty.
   */
  protected readonly generatedSuggestions = computed<SuggestedPost[] | null>(() => {
    const insights = this.calculatedInsights();
    return insights ? buildSuggestedPosts(insights) : null;
  });

  /**
   * Single view model the template binds to. Recomputes when the selection, the
   * calculated insights, or the generated suggestions change. Falls back to the
   * placeholder insights AND placeholder suggestions (the function's defaults)
   * whenever no imported data is available.
   */
  protected readonly vm = computed<ActivatePlusViewModel>(() =>
    createActivatePlusViewModel(
      this.selectedId(),
      this.calculatedInsights() ?? undefined,
      this.generatedSuggestions() ?? undefined,
    ),
  );

  protected select(id: string): void {
    this.selectedId.set(id);
  }

  /** Toggle the Import Data panel open/closed. */
  protected toggleImport(): void {
    this.importOpen.update((open) => !open);
  }

  /**
   * Apply a workbook slot change from the Import Data panel. Validates only the
   * .xlsx extension (no workbook parsing yet) and stores the File in memory.
   * Assigning a single signal per slot inherently keeps exactly one file each:
   * a new pick replaces the prior file; a clear sets it back to null.
   */
  protected onWorkbookChange(selection: WorkbookSelection): void {
    if (selection.file && !this.isXlsx(selection.file)) {
      this.toast.error('Unsupported file', 'Please choose an .xlsx workbook.');
      return;
    }
    if (selection.slot === 'trustIndex') {
      this.trustIndexFile.set(selection.file);
    } else {
      this.benchmarkFile.set(selection.file);
    }
    // A file changed → any previously parsed/calculated result is stale.
    this.trustIndexWorkbook.set(null);
    this.benchmarkWorkbook.set(null);
    this.calculatedInsights.set(null); // revert the cards to placeholder data
  }

  private isXlsx(file: File): boolean {
    return file.name.toLowerCase().endsWith('.xlsx');
  }

  /**
   * Read + structurally validate both selected workbooks, then calculate Trust
   * Insights from them and feed those into the view model. No persistence, no
   * backend. If parsing or calculation fails, the page falls back to placeholder
   * data and stays fully usable.
   */
  protected async importWorkbooks(): Promise<void> {
    const trustIndex = this.trustIndexFile();
    const benchmark = this.benchmarkFile();
    if (!trustIndex || !benchmark || this.parsing()) return;

    this.parsing.set(true);
    try {
      const [trustIndexWorkbook, benchmarkWorkbook] = await Promise.all([
        this.importService.parseTrustIndex(trustIndex),
        this.importService.parseBenchmark(benchmark),
      ]);
      this.trustIndexWorkbook.set(trustIndexWorkbook);
      this.benchmarkWorkbook.set(benchmarkWorkbook);
      this.applyCalculatedInsights(trustIndexWorkbook, benchmarkWorkbook);
    } catch (error) {
      this.trustIndexWorkbook.set(null);
      this.benchmarkWorkbook.set(null);
      this.calculatedInsights.set(null);
      const message =
        error instanceof WorkbookValidationError
          ? error.message
          : 'We couldn’t parse the workbooks. Please check the files and try again.';
      this.toast.error('Import failed', message);
    } finally {
      this.parsing.set(false);
    }
  }

  /**
   * Calculate Trust Insights from the parsed workbooks and apply them to the
   * view model (via the calculatedInsights signal). On an empty result or an
   * unexpected calculation error, falls back to placeholder data and notifies.
   */
  private applyCalculatedInsights(
    trustIndex: ParsedTrustIndexWorkbook,
    benchmark: ParsedBenchmarkWorkbook,
  ): void {
    try {
      const insights = calculateTrustInsights(trustIndex, benchmark);
      if (insights.length === 0) {
        this.calculatedInsights.set(null);
        this.toast.info(
          'Workbooks imported',
          'No Trust Insights could be derived from these files — showing sample data.',
        );
        return;
      }
      this.calculatedInsights.set(insights);
      this.toast.success(
        'Workbooks imported',
        `Loaded ${insights.length} Trust Insight${insights.length === 1 ? '' : 's'} from your data.`,
      );
    } catch {
      this.calculatedInsights.set(null);
      this.toast.error(
        'Calculation failed',
        'We imported the files but couldn’t derive Trust Insights — showing sample data.',
      );
    }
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

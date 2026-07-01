import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TrustIndexPanel } from './trust-index-panel/trust-index-panel';
import { PostPreviewPanel } from './post-preview-panel/post-preview-panel';
import {
  ImportDataPanel,
  WorkbookSelection,
} from './import-data-panel/import-data-panel';
import { ActivatePlusViewModel, SuggestedPost, TrustInsight } from './activate-plus.models';
import {
  ACTIVATE_PLUS_COMPANY,
  ACTIVATE_PLUS_SUGGESTIONS,
  createActivatePlusViewModel,
} from './activate-plus.data';
import { buildActivatePlusBrief } from './activate-plus.brief';
import { buildCompanyProfile } from './activate-plus.company';
import { buildStatementSuggestedPosts } from './suggestions/statement-suggested-post-builder';
import { ActivatePlusImportService } from './import/activate-plus-import.service';
import { buildStatementScores } from './calculation/statement-score-builder';
import { buildDimensionSummaries } from './calculation/dimension-summary-builder';
import {
  buildStatementHighlights,
  StatementHighlights,
} from './calculation/statement-highlight-builder';
import { buildBenchmarkInsights } from './benchmark/benchmark-insight-builder';
import { resolveBenchmarkColumn } from './calculation/benchmark-resolver';
import { formatBenchmarkLabel } from './benchmark/benchmark-label';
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
 * Dimension-card source. When false (Phase 11.1), the cards show the client's
 * real Trust Index scores + benchmark (buildStatementScores →
 * buildDimensionSummaries): companyScore = client %, benchmarkScore = benchmark
 * (drawn as the score-bar marker), comparison = delta vs benchmark. When true it
 * falls back to the old prototype behaviour that displayed the benchmark % as the
 * headline number (buildBenchmarkInsights). Kept as a toggle; no calculations
 * differ between the two — only which existing builder feeds the cards.
 */
const PROTOTYPE_MODE = false;

/**
 * Activate+ — turns Trust Index results into employer-branding content.
 * Owns the page view model (data + current selection) and passes typed slices
 * down to presentational panels. Prototype: data is local; no services/API.
 */
@Component({
  selector: 'app-activate-plus',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TrustIndexPanel, PostPreviewPanel, ImportDataPanel, Button, Icon],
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
  /**
   * Parsed workbook objects. Both are kept available: the benchmark feeds the
   * cards in prototype mode, and the Trust Index workbook provides the Focus Area
   * grouping now and the calculated company scores for the future production switch.
   */
  protected readonly trustIndexWorkbook = signal<ParsedTrustIndexWorkbook | null>(null);
  protected readonly benchmarkWorkbook = signal<ParsedBenchmarkWorkbook | null>(null);
  /** Both workbooks parsed successfully. */
  protected readonly imported = computed(
    () => !!this.trustIndexWorkbook() && !!this.benchmarkWorkbook(),
  );

  /**
   * Trust Insights that feed the cards, or null when nothing has been imported
   * (→ placeholder). Source depends on PROTOTYPE_MODE: benchmark percentages in
   * prototype mode, calculated company scores otherwise. Set once at import time
   * so the `vm` computed stays pure (no side effects).
   */
  protected readonly displayInsights = signal<TrustInsight[] | null>(null);

  /**
   * Suggested posts generated from the imported Statement Highlights (top
   * statements), or null when none exist (→ placeholder). Pure derivation — safe
   * inside a computed (no side effects).
   */
  protected readonly generatedSuggestions = computed<SuggestedPost[] | null>(() => {
    const highlights = this.statementHighlights();
    return highlights
      ? buildStatementSuggestedPosts(highlights, this.companyProfile(), this.benchmarkLabel())
      : null;
  });

  /** Company profile from the imported workbook, or null → placeholder. Pure. */
  protected readonly companyProfile = computed(() => {
    const trust = this.trustIndexWorkbook();
    return trust ? buildCompanyProfile(trust.client, ACTIVATE_PLUS_COMPANY) : null;
  });

  /**
   * Ranked statement highlights derived from the single statement-maths source.
   * Exposed for a later phase — NOT yet wired into the template (nothing changes
   * visually). Null until both workbooks are imported. Pure computed.
   */
  protected readonly statementHighlights = computed<StatementHighlights | null>(() => {
    const trust = this.trustIndexWorkbook();
    const bench = this.benchmarkWorkbook();
    if (!trust || !bench) return null;
    return buildStatementHighlights(buildStatementScores(trust, bench));
  });

  /** User-facing benchmark name for the preview card ('' → hidden in placeholder mode). */
  protected readonly benchmarkLabel = computed(() => {
    const bench = this.benchmarkWorkbook();
    if (!bench) return '';
    return formatBenchmarkLabel(resolveBenchmarkColumn(bench, {})?.label) ?? '';
  });

  /** Respondent count from the imported Organization sheet (null in placeholder mode). */
  protected readonly respondentCount = computed(
    () => this.trustIndexWorkbook()?.organizationResponses.length ?? null,
  );

  /** Data provenance note shown at the bottom of the results panel (imported only). */
  protected readonly sourceNote = computed(() => {
    const trust = this.trustIndexWorkbook();
    const bench = this.benchmarkWorkbook();
    if (!trust || !bench) return '';
    const company = this.companyProfile()?.name ?? '';
    const column = resolveBenchmarkColumn(bench, {});
    const label = formatBenchmarkLabel(column?.label) ?? 'Sector Benchmark';
    const responses = column?.responseCount;
    const responsePart = responses != null ? ` (${responses.toLocaleString()} responses)` : '';
    return `Emprising Trust Index™ · ${company} · ${trust.organizationResponses.length} respondents · Benchmark: ${label}${responsePart}`;
  });

  /**
   * Single view model the template binds to. Recomputes when the selection, the
   * display insights, the generated suggestions, or the company change. Falls
   * back to the placeholder insights, suggestions AND company (the function's
   * defaults) whenever no imported data is available.
   */
  protected readonly vm = computed<ActivatePlusViewModel>(() =>
    createActivatePlusViewModel(
      this.selectedId(),
      this.displayInsights() ?? undefined,
      this.generatedSuggestions() ?? undefined,
      this.companyProfile() ?? undefined,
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
    // A file changed → any previously parsed/derived result is stale.
    this.trustIndexWorkbook.set(null);
    this.benchmarkWorkbook.set(null);
    this.displayInsights.set(null); // revert the cards to placeholder data
  }

  private isXlsx(file: File): boolean {
    return file.name.toLowerCase().endsWith('.xlsx');
  }

  /**
   * Read + structurally validate both selected workbooks, then build the display
   * Trust Insights from them and feed those into the view model. No persistence,
   * no backend. If parsing or insight-building fails, the page falls back to
   * placeholder data and stays fully usable.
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
      this.applyInsights(trustIndexWorkbook, benchmarkWorkbook);
    } catch (error) {
      this.trustIndexWorkbook.set(null);
      this.benchmarkWorkbook.set(null);
      this.displayInsights.set(null);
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
   * Build the display Trust Insights from the parsed workbooks and apply them to
   * the view model (via the displayInsights signal). In PROTOTYPE_MODE the cards
   * are populated from benchmark percentages (buildBenchmarkInsights); otherwise
   * from the calculated company scores (buildStatementScores → dimension
   * summaries). On an empty result or unexpected error, falls back to placeholder
   * data and notifies. The Trust Index workbook is still parsed + kept.
   */
  private applyInsights(
    trustIndex: ParsedTrustIndexWorkbook,
    benchmark: ParsedBenchmarkWorkbook,
  ): void {
    try {
      const insights = PROTOTYPE_MODE
        ? buildBenchmarkInsights(trustIndex, benchmark)
        : buildDimensionSummaries(buildStatementScores(trustIndex, benchmark), trustIndex);
      if (insights.length === 0) {
        this.displayInsights.set(null);
        this.toast.info(
          'Workbooks imported',
          'No Trust Insights could be derived from these files — showing sample data.',
        );
        return;
      }
      this.displayInsights.set(insights);
      this.toast.success(
        'Workbooks imported',
        `Loaded ${insights.length} Trust Insight${insights.length === 1 ? '' : 's'} from your data.`,
      );
    } catch {
      this.displayInsights.set(null);
      this.toast.error(
        'Import processing failed',
        'We imported the files but couldn’t build Trust Insights — showing sample data.',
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
    // Pass the imported workbooks so the builder can enrich the brief; it falls
    // back to the base brief when they are null (no import yet).
    const prompt = buildActivatePlusBrief(
      company,
      insight,
      selectedSuggestion,
      this.trustIndexWorkbook(),
      this.benchmarkWorkbook(),
    );
    this.store.loadFromActivatePlus({ prompt, contentType: 'text' });
    this.router.navigate(['/create-post']);
  }
}

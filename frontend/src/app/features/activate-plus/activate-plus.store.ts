import { computed, inject, Injectable, signal } from '@angular/core';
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
import {
  buildDimensionSummaries,
  buildStatementDimensionMap,
} from './calculation/dimension-summary-builder';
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
import { WorkbookSelection } from './import-data-panel/import-data-panel';
import { PromptAnswers, PromptQuestion } from './prompt-generation.models';
import { PROMPT_QUESTIONS } from './prompt-generation.data';
import { buildPromptContext } from './prompt-context';
import { PromptApiService } from '../../core/api/prompt-api.service';
import {
  ActivatePlusPromptContext,
  GeneratePromptRequest,
  PromptQuestionAnswer,
} from '../../core/models/prompt.models';
import { ToastService } from '../../core/services/toast.service';
import { BrandApiService } from '../../core/api/brand-api.service';
import { BestStrengthApiService } from '../../core/api/best-strength-api.service';
import { BestStrengthState } from '../../core/models/best-strength.models';
import { BrandProfile, emptyBrandProfile } from '../../core/models/brand-profile.models';
import {
  clearStoredBrandProfile,
  readBrandProfile,
  writeBrandProfile,
} from './brand-profile-storage';

/**
 * Dimension-card source. When false (Phase 11.1), the cards show the client's
 * real Trust Index scores + benchmark (buildStatementScores →
 * buildDimensionSummaries). When true it falls back to the old prototype
 * behaviour that displayed the benchmark % as the headline number
 * (buildBenchmarkInsights). No calculations differ between the two — only which
 * existing builder feeds the cards.
 */
const PROTOTYPE_MODE = false;

/**
 * The 5 core GPTW dimensions, lower-cased for matching. The FocusAreas sheet also yields
 * composite indices and extra categories (DEI, Engagement Index, Values Index, …), which are
 * valid TrustInsights but are NOT dimensions. Mirrors TrustIndexPanel's CORE_DIMENSIONS.
 */
const CORE_DIMENSIONS: ReadonlySet<string> = new Set([
  'credibility',
  'respect',
  'fairness',
  'pride',
  'camaraderie',
]);

/**
 * Root-provided store that owns ALL Activate+ state — selected files, parsed
 * workbooks, calculated insights, and the current suggestion selection — plus
 * the pure derivations that feed the page.
 *
 * Because it is `providedIn: 'root'` it is a single app-lifetime instance, so
 * the state survives route changes: leaving Activate+ destroys the *component*,
 * not this store, and returning re-binds to the same signals with no re-parse
 * and no re-import. State is only cleared by an explicit user action
 * (`onWorkbookChange` on remove/replace, or `reset()`) or a browser refresh.
 *
 * All the maths still lives in the existing pure builders/services; this store
 * only holds state and calls them — it re-implements nothing.
 */
@Injectable({ providedIn: 'root' })
export class ActivatePlusStore {
  private readonly importService = inject(ActivatePlusImportService);
  private readonly promptApi = inject(PromptApiService);
  private readonly brandApi = inject(BrandApiService);
  private readonly bestStrengthApi = inject(BestStrengthApiService);
  private readonly toast = inject(ToastService);

  // ----- Persistent state -----
  /** Selected workbooks, held in memory only. */
  readonly trustIndexFile = signal<File | null>(null);
  readonly benchmarkFile = signal<File | null>(null);
  /** True while parsing/validating. */
  readonly parsing = signal(false);
  /** Parsed workbook objects (the source for every derivation below). */
  readonly trustIndexWorkbook = signal<ParsedTrustIndexWorkbook | null>(null);
  readonly benchmarkWorkbook = signal<ParsedBenchmarkWorkbook | null>(null);
  /**
   * Trust Insights that feed the dimension cards, or null when nothing has been
   * imported (→ placeholder). Set once at import time so the derivations below
   * stay pure.
   */
  readonly displayInsights = signal<TrustInsight[] | null>(null);
  /** Currently selected suggestion (defaults to the first). */
  private readonly selectedId = signal(ACTIVATE_PLUS_SUGGESTIONS[0].id);

  // ----- Prompt generation (static questions + server-side prompt assembly) -----
  /** True once the user has started the prompt-generation flow. */
  readonly promptStarted = signal(false);
  /** True while the prompt is being generated server-side (finishPrompt). */
  readonly promptLoading = signal(false);
  /** The generation-ready prompt, or null until produced. */
  readonly generatedPrompt = signal<string | null>(null);
  /** Clarifying questions to ask (empty until a future phase populates them). */
  readonly promptQuestions = signal<PromptQuestion[]>([]);
  /** The user's answers, keyed by question id → chosen option id. */
  readonly promptAnswers = signal<PromptAnswers>({});
  /** Index of the question currently shown (0-based). */
  readonly promptStepIndex = signal(0);
  /** True once the user has finished the questionnaire (answers kept). */
  readonly promptCompleted = signal(false);

  // ----- Brand guidelines (optional; steers generation when set) -----
  /** The active, confirmed brand profile, rehydrated from localStorage. Null → current behavior. */
  readonly brandProfile = signal<BrandProfile | null>(this.loadBrandProfile());
  /** The profile currently under review in the panel (extracted, manual, or being edited). */
  readonly brandDraft = signal<BrandProfile | null>(null);
  /** True while the review panel is open. */
  readonly brandReviewOpen = signal(false);
  /** True while a PDF is being extracted. */
  readonly brandExtracting = signal(false);
  /** The selected brand PDF (slot display only). */
  readonly brandFile = signal<File | null>(null);

  // ----- Best Strength (AI post preview for the strongest statement) -----
  /** Idle until the user asks; then loading → done (with copy) or error. */
  readonly bestStrengthState = signal<BestStrengthState>({ status: 'idle', result: null });

  /** The question currently shown, or null when there are none. */
  readonly promptCurrentQuestion = computed<PromptQuestion | null>(
    () => this.promptQuestions()[this.promptStepIndex()] ?? null,
  );
  /** Total number of questions. */
  readonly promptStepCount = computed(() => this.promptQuestions().length);
  /** The chosen option id for the current question, or null if unanswered. */
  readonly promptCurrentAnswer = computed<string | null>(() => {
    const question = this.promptCurrentQuestion();
    return question ? this.promptAnswers()[question.id] ?? null : null;
  });
  /** True on the first question. */
  readonly promptIsFirst = computed(() => this.promptStepIndex() === 0);
  /** True on the last question. */
  readonly promptIsLast = computed(
    () => this.promptStepIndex() === this.promptStepCount() - 1,
  );

  // ----- Derived state (pure) -----
  /** Both workbooks parsed successfully. */
  readonly imported = computed(
    () => !!this.trustIndexWorkbook() && !!this.benchmarkWorkbook(),
  );

  /** Company profile from the imported workbook, or null → placeholder. */
  readonly companyProfile = computed(() => {
    const trust = this.trustIndexWorkbook();
    return trust ? buildCompanyProfile(trust.client, ACTIVATE_PLUS_COMPANY) : null;
  });

  /** Ranked statement highlights derived from the single statement-maths source. */
  readonly statementHighlights = computed<StatementHighlights | null>(() => {
    const trust = this.trustIndexWorkbook();
    const bench = this.benchmarkWorkbook();
    if (!trust || !bench) return null;
    return buildStatementHighlights(buildStatementScores(trust, bench));
  });

  /** The single strongest statement (highest client %), or null before import. */
  readonly topStatement = computed(
    () => this.statementHighlights()?.strongestStatements[0] ?? null,
  );

  /** True once the results are loaded and a strongest statement exists to celebrate. */
  readonly bestStrengthAvailable = computed(() => this.imported() && !!this.topStatement());

  /**
   * The top-performing dimension: the highest-scoring of the 5 core GPTW dimensions.
   *
   * buildDimensionSummaries emits one TrustInsight per FocusArea COLUMN, which includes
   * composite indices and extra categories (DEI, Engagement Index, …) — not just the five
   * dimensions. Filter to the core five first, exactly as TrustIndexPanel does for its
   * cards, so the right panel and the left column agree. Ties keep the earliest
   * (deterministic). Null before import.
   */
  readonly bestDimension = computed<TrustInsight | null>(() => {
    const insights = this.displayInsights();
    if (!insights || insights.length === 0) return null;

    const core = insights.filter((insight) =>
      CORE_DIMENSIONS.has(insight.title.trim().toLowerCase()),
    );
    // Same fallback rule as TrustIndexPanel: use the core five only when they're really there.
    const candidates = core.length >= 2 ? core : insights;

    return candidates.reduce(
      (best, insight) => (insight.companyScore > best.companyScore ? insight : best),
      candidates[0],
    );
  });

  /**
   * The highest client-scoring statement *within* the best dimension. Reuses the
   * `topStatement` the dimension summary already resolved (Focus Area statement texts
   * → survey numbers → scores), so nothing is recomputed here.
   */
  readonly bestDimensionTopStatement = computed(
    () => this.bestDimension()?.topStatement ?? null,
  );

  /**
   * The dimension the right panel describes: the Focus Area owning the currently
   * selected suggestion. Statement-driven suggestions carry their parent Focus Area
   * as `dimensionId`; when that is null (or resolves to nothing) we fall back to the
   * top-performing dimension, so the panel always has something real to show.
   */
  readonly selectedInsight = computed<TrustInsight | null>(() => {
    const { insights, selectedSuggestion } = this.vm();
    const dimensionId = selectedSuggestion.dimensionId;
    const match = dimensionId ? insights.find((i) => i.id === dimensionId) : undefined;
    return match ?? this.bestDimension();
  });

  /**
   * The statement the right panel quotes AND the AI writes about — the selected
   * suggestion's own source statement. Falls back to the best dimension's top
   * statement for placeholder suggestions, which carry no StatementScore.
   */
  readonly selectedTopStatement = computed(
    () => this.vm().selectedSuggestion.statement ?? this.bestDimensionTopStatement(),
  );

  /** True when the selected dimension is also the top-performing one (drives the panel label). */
  readonly selectedIsBestDimension = computed(() => {
    const selected = this.selectedInsight();
    return !!selected && selected.id === this.bestDimension()?.id;
  });

  /** User-facing benchmark name for the preview card ('' → hidden in placeholder mode). */
  readonly benchmarkLabel = computed(() => {
    const bench = this.benchmarkWorkbook();
    if (!bench) return '';
    return formatBenchmarkLabel(resolveBenchmarkColumn(bench, {})?.label) ?? '';
  });

  /** Suggested posts generated from the imported Statement Highlights, or null. */
  readonly generatedSuggestions = computed<SuggestedPost[] | null>(() => {
    const highlights = this.statementHighlights();
    if (!highlights) return null;
    const trust = this.trustIndexWorkbook();
    const dimensionByStatement = trust ? buildStatementDimensionMap(trust) : null;
    return buildStatementSuggestedPosts(
      highlights,
      this.companyProfile(),
      this.benchmarkLabel(),
      dimensionByStatement,
    );
  });

  /**
   * Suggestion id → its parent Trust Index dimension's accent colour. Resolves each
   * suggestion's source statement to the Focus Area (dimension) it belongs to, then
   * reuses that dimension's `insight.color` — the exact colour its card renders — so
   * suggestions stay in sync with the dimension cards. Presentation only; the
   * suggestion's insightId and prompt generation are untouched.
   */
  readonly suggestionAccents = computed<Record<string, string>>(() => {
    const trust = this.trustIndexWorkbook();
    const insights = this.displayInsights();
    const suggestions = this.generatedSuggestions();
    if (!trust || !insights || !suggestions) return {};

    const dimensionByStatement = buildStatementDimensionMap(trust);
    const colorById = new Map(insights.map((insight) => [insight.id, insight.color]));

    const accents: Record<string, string> = {};
    for (const post of suggestions) {
      const stmtNum = post.statement?.stmtNum;
      const dimensionId = stmtNum != null ? dimensionByStatement.get(stmtNum) : undefined;
      const color = dimensionId ? colorById.get(dimensionId) : undefined;
      if (color) accents[post.id] = color;
    }
    return accents;
  });

  /** Respondent count from the imported Organization sheet (null in placeholder mode). */
  readonly respondentCount = computed(
    () => this.trustIndexWorkbook()?.organizationResponses.length ?? null,
  );

  /** Data provenance note shown at the bottom of the results panel (imported only). */
  readonly sourceNote = computed(() => {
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
  readonly vm = computed<ActivatePlusViewModel>(() =>
    createActivatePlusViewModel(
      this.selectedId(),
      this.displayInsights() ?? undefined,
      this.generatedSuggestions() ?? undefined,
      this.companyProfile() ?? undefined,
    ),
  );

  // ----- Commands -----
  /** Select a suggestion. The previous AI commendation described the old statement, so drop it. */
  select(id: string): void {
    if (this.selectedId() === id) return;
    this.selectedId.set(id);
    this.resetBestStrength();
  }

  /**
   * Begin the prompt-generation flow: load the static clarifying questions and show
   * them from the first step. The questions are a fixed, curated set (no AI round-trip),
   * so this is synchronous; the prompt itself is still generated server-side in
   * finishPrompt().
   */
  startPromptGeneration(): void {
    this.promptStarted.set(true);
    this.generatedPrompt.set(null);
    this.promptAnswers.set({});
    this.promptStepIndex.set(0);
    this.promptCompleted.set(false);
    this.promptQuestions.set(PROMPT_QUESTIONS);
    this.promptLoading.set(false);
  }

  /** Record the chosen option for the question currently shown. */
  answerCurrentQuestion(optionId: string): void {
    const question = this.promptCurrentQuestion();
    if (!question) return;
    this.promptAnswers.update((answers) => ({ ...answers, [question.id]: optionId }));
  }

  /** Advance to the next question (requires the current one to be answered). */
  promptNext(): void {
    if (this.promptIsLast() || !this.promptCurrentAnswer()) return;
    this.promptStepIndex.update((i) => i + 1);
  }

  /** Go back to the previous question. */
  promptBack(): void {
    if (this.promptIsFirst()) return;
    this.promptStepIndex.update((i) => i - 1);
  }

  /**
   * Finish the questionnaire: send the calculated context + selected suggestion +
   * answers to the backend, which returns the generation-ready prompt. Only valid
   * on the final, answered question. Shows loading while the request is in flight;
   * on success stores the prompt (the panel then shows it in place of the
   * questionnaire) and marks the flow completed. No AI runs here — the prompt is
   * composed server-side. Request errors are surfaced by the global interceptor.
   */
  finishPrompt(): void {
    if (!this.promptIsLast() || !this.promptCurrentAnswer() || this.promptLoading()) return;

    this.promptLoading.set(true);
    this.promptApi.generate(this.buildPromptRequest()).subscribe({
      next: (response) => {
        this.generatedPrompt.set(response.prompt);
        this.promptCompleted.set(true);
        this.promptLoading.set(false);
      },
      error: () => {
        this.promptLoading.set(false); // toast handled by the global error interceptor
      },
    });
  }

  // ----- Brand guidelines commands -----

  /** A brand PDF was picked (or cleared) in the upload slot. Picking triggers extraction. */
  onBrandFileChange(file: File | null): void {
    this.brandFile.set(file);
    if (file) this.extractBrandProfile(file);
  }

  /** Upload + extract the brand PDF; on success open the review panel pre-filled. */
  private extractBrandProfile(file: File): void {
    this.brandExtracting.set(true);
    this.brandApi.extract(file).subscribe({
      next: (profile) => {
        this.brandDraft.set(profile);
        this.brandReviewOpen.set(true);
        this.brandExtracting.set(false);
      },
      error: (err: { status?: number }) => {
        this.brandExtracting.set(false);
        // 422 → couldn't read the PDF; open manual entry (interceptor already toasted the reason).
        if (err?.status === 422) {
          this.brandDraft.set(emptyBrandProfile());
          this.brandReviewOpen.set(true);
        }
      },
    });
  }

  /** Open the review panel empty for manual entry. */
  enterBrandManually(): void {
    this.brandDraft.set(emptyBrandProfile());
    this.brandReviewOpen.set(true);
  }

  /** Re-open the review panel to edit the active profile. */
  editBrandProfile(): void {
    this.brandDraft.set(this.brandProfile() ?? emptyBrandProfile());
    this.brandReviewOpen.set(true);
  }

  /** Confirm the reviewed profile: make it active + persist. */
  confirmBrandProfile(profile: BrandProfile): void {
    this.brandProfile.set(profile);
    this.persistBrandProfile(profile);
    this.brandReviewOpen.set(false);
    this.brandDraft.set(null);
    this.toast.success(
      'Brand profile applied',
      profile.brandName ? `Using ${profile.brandName}.` : 'Brand guidelines will steer generation.',
    );
  }

  /** Close the review panel without applying. */
  cancelBrandReview(): void {
    this.brandReviewOpen.set(false);
    this.brandDraft.set(null);
    this.brandFile.set(null);
  }

  /** Remove the active brand profile (reverts to default generation). */
  removeBrandProfile(): void {
    this.brandProfile.set(null);
    this.brandFile.set(null);
    this.clearBrandStorage();
  }

  // ----- Best Strength commands -----

  /**
   * Ask the backend for a short insight about the statement the panel is showing —
   * the selected suggestion's own statement, not the globally strongest one. Nothing
   * is recomputed here; the statement is read straight from `selectedTopStatement`,
   * which is the exact StatementScore rendered in the card. Errors are surfaced by the
   * global interceptor; the panel shows a retry via the error state.
   */
  loadBestStrength(): void {
    if (this.bestStrengthState().status === 'loading') return;

    const statement = this.selectedTopStatement();
    if (!statement) return;

    this.bestStrengthState.set({ status: 'loading', result: null });

    this.bestStrengthApi
      .generate({
        statementText: statement.text,
        clientPct: statement.clientPct,
        benchmarkPct: statement.benchmarkPct,
        delta: statement.delta,
        companyName: this.vm().company.name,
      })
      .subscribe({
        next: (result) => this.bestStrengthState.set({ status: 'done', result }),
        error: () => this.bestStrengthState.set({ status: 'error', result: null }),
      });
  }

  /** Return the Best Strength card to its initial prompt (also used on re-import/reset). */
  resetBestStrength(): void {
    this.bestStrengthState.set({ status: 'idle', result: null });
  }

  private loadBrandProfile(): BrandProfile | null {
    return typeof localStorage === 'undefined' ? null : readBrandProfile(localStorage);
  }

  private persistBrandProfile(profile: BrandProfile): void {
    if (typeof localStorage !== 'undefined') writeBrandProfile(localStorage, profile);
  }

  private clearBrandStorage(): void {
    if (typeof localStorage !== 'undefined') clearStoredBrandProfile(localStorage);
  }

  /**
   * The compact Activate+ context sent to the backend for prompt generation. Reads
   * straight from the view model + already-calculated insight/highlights — nothing is
   * recomputed here.
   */
  private buildContext(): ActivatePlusPromptContext {
    return buildPromptContext(this.vm(), this.benchmarkName(), this.brandProfile());
  }

  /**
   * The benchmark cohort name for copy, derived from the display label
   * (e.g. "UK Best Workplaces Benchmark" → "UK Best Workplaces"). Falls back to
   * "sector benchmark" when no benchmark has been resolved.
   */
  private benchmarkName(): string {
    const label = this.benchmarkLabel().trim();
    if (!label) return 'sector benchmark';
    return label.replace(/\s*benchmark\s*$/i, '').trim() || 'sector benchmark';
  }

  /** Assemble the prompt-generation request from the shared context + the answers. */
  private buildPromptRequest(): GeneratePromptRequest {
    const answers: PromptQuestionAnswer[] = this.promptQuestions().flatMap((question) => {
      const optionId = this.promptAnswers()[question.id];
      if (!optionId) return [];
      const option = question.options.find((o) => o.id === optionId);
      return [
        {
          questionId: question.id,
          question: question.question,
          optionId,
          optionLabel: option?.label ?? optionId,
        },
      ];
    });

    return { context: this.buildContext(), answers };
  }

  /**
   * Apply a workbook slot change from the Import Data panel. Validates only the
   * .xlsx extension (no workbook parsing yet) and stores the File in memory.
   * Assigning a single signal per slot inherently keeps exactly one file each:
   * a new pick replaces the prior file; a clear sets it back to null.
   */
  onWorkbookChange(selection: WorkbookSelection): void {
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
    this.resetBestStrength(); // the previous strongest statement no longer applies
  }

  /**
   * Read + structurally validate both selected workbooks, then build the display
   * Trust Insights from them. No persistence, no backend. If parsing or
   * insight-building fails, the page falls back to placeholder data and stays
   * fully usable.
   */
  async importWorkbooks(): Promise<void> {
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
      this.seedSelectionFromBestDimension();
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
   * Build the Create Post brief for the currently selected suggestion. Resolves
   * the Trust Insight the suggestion celebrates (falling back to the first) and
   * passes the imported workbooks so the builder can enrich the brief.
   */
  buildBrief(): string {
    const { selectedSuggestion, company, insights } = this.vm();
    const insight =
      insights.find((i) => i.id === selectedSuggestion.insightId) ?? insights[0];
    return buildActivatePlusBrief(
      company,
      insight,
      selectedSuggestion,
      this.trustIndexWorkbook(),
      this.benchmarkWorkbook(),
    );
  }

  /** Clear the whole session back to the empty state (explicit reset). */
  reset(): void {
    this.resetBestStrength();
    this.trustIndexFile.set(null);
    this.benchmarkFile.set(null);
    this.parsing.set(false);
    this.trustIndexWorkbook.set(null);
    this.benchmarkWorkbook.set(null);
    this.displayInsights.set(null);
    this.selectedId.set(ACTIVATE_PLUS_SUGGESTIONS[0].id);
    this.promptStarted.set(false);
    this.promptLoading.set(false);
    this.generatedPrompt.set(null);
    this.promptQuestions.set([]);
    this.promptAnswers.set({});
    this.promptStepIndex.set(0);
    this.promptCompleted.set(false);
  }

  private isXlsx(file: File): boolean {
    return file.name.toLowerCase().endsWith('.xlsx');
  }

  /**
   * Open the right panel on the top-performing dimension rather than on whichever
   * suggestion happens to sort first. Called after applyInsights, so displayInsights
   * (and therefore bestDimension) is already populated. Suggestions are ordered by
   * client % descending, so the first match is that dimension's strongest statement.
   * No match (placeholder suggestions, or a dimension with no suggestion of its own)
   * leaves the existing selection untouched.
   */
  private seedSelectionFromBestDimension(): void {
    const best = this.bestDimension();
    if (!best) return;

    const match = this.generatedSuggestions()?.find((post) => post.dimensionId === best.id);
    if (match) this.select(match.id);
  }

  /**
   * Build the display Trust Insights from the parsed workbooks. In PROTOTYPE_MODE
   * the cards are populated from benchmark percentages (buildBenchmarkInsights);
   * otherwise from the calculated company scores (buildStatementScores →
   * dimension summaries). On an empty result or unexpected error, falls back to
   * placeholder data and notifies.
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
}

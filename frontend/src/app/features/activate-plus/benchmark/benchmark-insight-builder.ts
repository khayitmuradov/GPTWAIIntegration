/**
 * Prototype-mode benchmark insight builder. Pure TypeScript — no Angular, no
 * services, no I/O, no side effects.
 *
 * For stakeholder demos the Trust Insight cards should show the BENCHMARK
 * percentages (a strong, desirable-looking dataset) rather than the demo
 * company's real ~58% scores. This builder reuses the single statement-maths
 * source (buildStatementScores → buildDimensionSummaries) and then presents each
 * dimension's benchmark average as the headline score — it does NOT recompute
 * any percentages itself.
 *
 *   ParsedTrustIndexWorkbook + ParsedBenchmarkWorkbook
 *     → TrustInsight[]   (companyScore = dimension benchmark average)
 */
import { ParsedBenchmarkWorkbook, ParsedTrustIndexWorkbook } from '../import/workbook.models';
import { TrustInsight } from '../activate-plus.models';
import { BenchmarkColumnSelector, resolveBenchmarkColumn } from '../calculation/benchmark-resolver';
import { buildStatementScores } from '../calculation/statement-score-builder';
import { buildDimensionSummaries } from '../calculation/dimension-summary-builder';
import { formatBenchmarkLabel } from './benchmark-label';

/** Fallback benchmark label when the cohort column has no usable name. */
const DEFAULT_COMPARISON = 'Sector Benchmark';

export interface BenchmarkInsightOptions {
  /** Which benchmark cohort column to read (defaults to the first). */
  benchmark?: BenchmarkColumnSelector;
  /** Override the (user-facing) benchmark label. */
  comparisonText?: string;
}

/**
 * Build benchmark-driven Trust Insights, one per Focus Area, from the shared
 * dimension summaries. The dimension's benchmark average becomes the displayed
 * `companyScore` (no company-vs-benchmark delta in prototype mode); the
 * comparison text is a user-facing benchmark name.
 */
export function buildBenchmarkInsights(
  trustIndex: ParsedTrustIndexWorkbook,
  benchmark: ParsedBenchmarkWorkbook,
  options: BenchmarkInsightOptions = {},
): TrustInsight[] {
  const summaries = buildDimensionSummaries(
    buildStatementScores(trustIndex, benchmark, { benchmark: options.benchmark }),
    trustIndex,
  );

  const column = resolveBenchmarkColumn(benchmark, options.benchmark ?? {});
  // User-facing benchmark name (never developer wording like "Prototype …").
  const comparison = options.comparisonText ?? formatBenchmarkLabel(column?.label) ?? DEFAULT_COMPARISON;

  return summaries.map((summary) => ({
    ...summary,
    companyScore: summary.benchmarkScore, // prototype: show the benchmark as the headline score
    comparisonText: comparison,
  }));
}

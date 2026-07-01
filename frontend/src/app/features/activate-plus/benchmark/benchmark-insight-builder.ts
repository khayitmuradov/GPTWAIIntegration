/**
 * Prototype-mode benchmark insight builder. Pure TypeScript — no Angular, no
 * services, no I/O, no side effects.
 *
 * For stakeholder demos the Trust Insight cards should show the BENCHMARK
 * percentages (a strong, desirable-looking dataset) rather than the demo
 * company's real ~58% scores. This builder produces TrustInsight[] whose
 * `companyScore` IS the benchmark value.
 *
 *   ParsedTrustIndexWorkbook (FocusArea grouping) + ParsedBenchmarkWorkbook
 *     → TrustInsight[]   (companyScore = averaged benchmark %)
 *
 * It reuses the shared calculation helpers for grouping/lookup so the real
 * Trust Index calculator (Phase 7.3) is left completely untouched and remains
 * available for the eventual production switch. The Focus Area → statement
 * grouping lives in the Trust Index workbook, so both workbooks are required;
 * only benchmark values are ever used to produce the displayed score.
 */
import { ParsedBenchmarkWorkbook, ParsedTrustIndexWorkbook } from '../import/workbook.models';
import { TrustInsight } from '../activate-plus.models';
import { average, buildTextToSurveyNumber, normalizeStatementText } from '../calculation/trust-index-calculator';
import {
  BenchmarkColumnSelector,
  buildBenchmarkBySurveyOrder,
  resolveBenchmarkColumn,
} from '../calculation/benchmark-resolver';
import { formatBenchmarkLabel } from './benchmark-label';

/** Deterministic accent palette (kept in sync with the calculator's, cycled by order). */
const COMPOSITE_COLORS = ['#17926a', '#ff1628', '#f5a524', '#2f6fed', '#8b5cf6', '#0ea5e9'];

/** Fallback benchmark label when the cohort column has no usable name. */
const DEFAULT_COMPARISON = 'Sector Benchmark';

export interface BenchmarkInsightOptions {
  /** Which benchmark cohort column to read (defaults to the first). */
  benchmark?: BenchmarkColumnSelector;
  /** Override the (user-facing) benchmark label. */
  comparisonText?: string;
}

/**
 * Build benchmark-driven Trust Insights, one per Focus Area. Each composite's
 * `companyScore` is the average of its statements' benchmark percentages — no
 * company-vs-benchmark difference is computed in prototype mode. Composites with
 * no benchmark data are skipped.
 */
export function buildBenchmarkInsights(
  trustIndex: ParsedTrustIndexWorkbook,
  benchmark: ParsedBenchmarkWorkbook,
  options: BenchmarkInsightOptions = {},
): TrustInsight[] {
  const textToSurveyNumber = buildTextToSurveyNumber(trustIndex);
  const column = resolveBenchmarkColumn(benchmark, options.benchmark ?? {});
  const benchmarkBySurveyOrder = column
    ? buildBenchmarkBySurveyOrder(benchmark, column.index)
    : new Map<number, number>();

  // User-facing benchmark name (never developer wording like "Prototype …").
  const comparison = options.comparisonText ?? formatBenchmarkLabel(column?.label) ?? DEFAULT_COMPARISON;
  const insights: TrustInsight[] = [];
  let colorIndex = 0;

  for (const focusArea of trustIndex.focusAreas) {
    const title = cleanDimension(focusArea.dimension);
    if (title === '') continue;

    // Focus Area statements → survey numbers (via the Statements catalogue).
    const surveyNumbers: number[] = [];
    for (const text of focusArea.statementTexts) {
      const surveyNumber = textToSurveyNumber.get(normalizeStatementText(text));
      if (surveyNumber !== undefined) surveyNumbers.push(surveyNumber);
    }

    // Average the benchmark % for those survey numbers — this is the shown score.
    const benchmarkValues: number[] = [];
    for (const surveyNumber of surveyNumbers) {
      const value = benchmarkBySurveyOrder.get(surveyNumber);
      if (value !== undefined) benchmarkValues.push(value);
    }
    const benchmarkAverage = average(benchmarkValues);
    if (benchmarkAverage === null) continue; // no benchmark data for this composite

    const score = Math.round(benchmarkAverage);
    insights.push({
      id: slug(title),
      title,
      companyScore: score,
      benchmarkScore: score, // same source; no difference is drawn in prototype mode
      comparisonText: comparison,
      color: COMPOSITE_COLORS[colorIndex++ % COMPOSITE_COLORS.length],
    });
  }

  return insights;
}

/** Strip leading/trailing FocusArea markers (e.g. "*", "**") and whitespace. */
function cleanDimension(dimension: string): string {
  return dimension.replace(/^[*\s]+/, '').replace(/[*\s]+$/, '').trim();
}

/** Stable id slug from a composite title (matches the calculator's ids). */
function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

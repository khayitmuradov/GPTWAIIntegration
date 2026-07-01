/**
 * Activate+ calculation engine. Pure TypeScript — no Angular, no services, no
 * I/O, no side effects. Converts a parsed Trust Index workbook + parsed
 * Benchmark workbook into the existing TrustInsight[] domain model.
 *
 *   ParsedTrustIndexWorkbook + ParsedBenchmarkWorkbook → TrustInsight[]
 *
 * Composites come from the Trust Index "FocusAreas" sheet (dimension →
 * statement texts). For each composite:
 *   • companyScore   = average of its statements' % favourable
 *   • benchmarkScore = average of the same statements' benchmark % (one cohort)
 *   • difference     = companyScore − benchmarkScore
 */
import { ParsedBenchmarkWorkbook, ParsedTrustIndexWorkbook } from '../import/workbook.models';
import { TrustInsight } from '../activate-plus.models';
import {
  average,
  buildTextToSurveyNumber,
  computeStatementScores,
  normalizeStatementText,
} from './trust-index-calculator';
import {
  BenchmarkColumnSelector,
  buildBenchmarkBySurveyOrder,
  resolveBenchmarkColumn,
} from './benchmark-resolver';

/** Deterministic accent palette for composites (cycled by order). */
const COMPOSITE_COLORS = ['#17926a', '#ff1628', '#f5a524', '#2f6fed', '#8b5cf6', '#0ea5e9'];

export interface CalculateOptions {
  /** Which benchmark cohort column to compare against (defaults to the first). */
  benchmark?: BenchmarkColumnSelector;
}

/**
 * Calculate Trust Insights from the two parsed workbooks. Composites with no
 * resolvable company statements are skipped. The result is ready for the page
 * to consume, but this phase does NOT wire it in.
 */
export function calculateTrustInsights(
  trustIndex: ParsedTrustIndexWorkbook,
  benchmark: ParsedBenchmarkWorkbook,
  options: CalculateOptions = {},
): TrustInsight[] {
  const statementScores = computeStatementScores(trustIndex);
  const textToSurveyNumber = buildTextToSurveyNumber(trustIndex);

  const column = resolveBenchmarkColumn(benchmark, options.benchmark ?? {});
  const benchmarkBySurveyOrder = column
    ? buildBenchmarkBySurveyOrder(benchmark, column.index)
    : new Map<number, number>();

  const insights: TrustInsight[] = [];
  let colorIndex = 0;

  for (const focusArea of trustIndex.focusAreas) {
    const title = cleanDimension(focusArea.dimension);
    if (title === '') continue;

    // Composite statements → survey numbers (via the Statements catalogue).
    const surveyNumbers: number[] = [];
    for (const text of focusArea.statementTexts) {
      const surveyNumber = textToSurveyNumber.get(normalizeStatementText(text));
      if (surveyNumber !== undefined) surveyNumbers.push(surveyNumber);
    }

    // Company composite = average of its statements' % favourable.
    const companyStatementScores: number[] = [];
    for (const surveyNumber of surveyNumbers) {
      const statement = statementScores.get(surveyNumber);
      if (statement) companyStatementScores.push(statement.score);
    }
    const companyAverage = average(companyStatementScores);
    if (companyAverage === null) continue; // no usable company data for this composite

    // Benchmark composite = average of the same statements' benchmark %.
    const benchmarkStatementScores: number[] = [];
    for (const surveyNumber of surveyNumbers) {
      const value = benchmarkBySurveyOrder.get(surveyNumber);
      if (value !== undefined) benchmarkStatementScores.push(value);
    }
    const benchmarkAverage = average(benchmarkStatementScores);

    const companyScore = Math.round(companyAverage);
    const benchmarkScore = benchmarkAverage === null ? 0 : Math.round(benchmarkAverage);

    insights.push({
      id: slug(title),
      title,
      companyScore,
      benchmarkScore,
      comparisonText:
        benchmarkAverage === null
          ? 'No sector benchmark available'
          : comparisonText(companyScore - benchmarkScore),
      color: COMPOSITE_COLORS[colorIndex++ % COMPOSITE_COLORS.length],
    });
  }

  return insights;
}

/** Format the company-vs-benchmark gap in percentage points. */
export function comparisonText(difference: number): string {
  if (difference > 0) return `+${difference}pp above sector average`;
  if (difference < 0) return `${difference}pp below sector average`;
  return 'Equal to sector average';
}

/** Strip leading/trailing FocusArea markers (e.g. "*", "**") and whitespace. */
function cleanDimension(dimension: string): string {
  return dimension.replace(/^[*\s]+/, '').replace(/[*\s]+$/, '').trim();
}

/** Stable id slug from a composite title. */
function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

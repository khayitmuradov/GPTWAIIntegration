/**
 * Dimension summary builder. Pure TypeScript — no Angular, no services, no I/O,
 * no side effects. Rolls the per-statement scores up into the 5 Great Place To
 * Work dimensions (from the Trust Index Focus Areas) as the existing
 * TrustInsight model.
 *
 *   StatementScore[] + ParsedTrustIndexWorkbook → TrustInsight[]
 *
 * All statement maths already happened in buildStatementScores; this builder
 * only groups + averages those results (no percentage is recomputed here). It
 * replaces the previous calculateTrustInsights while producing the identical
 * TrustInsight shape (ids, titles, colours, "±pp" comparison text).
 */
import { ParsedTrustIndexWorkbook } from '../import/workbook.models';
import { TrustInsight } from '../activate-plus.models';
import { StatementScore } from './statement-score-builder';
import { average, buildTextToSurveyNumber, normalizeStatementText } from './trust-index-calculator';

/** Deterministic accent palette for composites (cycled by order). */
const COMPOSITE_COLORS = ['#17926a', '#ff1628', '#f5a524', '#2f6fed', '#8b5cf6', '#0ea5e9'];

/**
 * Build one TrustInsight per Focus Area by averaging its statements'
 * pre-computed client and benchmark percentages. Focus Areas with no matching
 * statement scores are skipped.
 */
export function buildDimensionSummaries(
  statementScores: StatementScore[],
  trustIndex: ParsedTrustIndexWorkbook,
): TrustInsight[] {
  const scoreByNumber = new Map(statementScores.map((s) => [s.stmtNum, s]));
  const textToSurveyNumber = buildTextToSurveyNumber(trustIndex);

  const insights: TrustInsight[] = [];
  let colorIndex = 0;

  for (const focusArea of trustIndex.focusAreas) {
    const title = cleanDimension(focusArea.dimension);
    if (title === '') continue;

    // Focus Area statements → survey numbers → the StatementScore rows we have.
    const matched: StatementScore[] = [];
    for (const text of focusArea.statementTexts) {
      const surveyNumber = textToSurveyNumber.get(normalizeStatementText(text));
      if (surveyNumber === undefined) continue;
      const score = scoreByNumber.get(surveyNumber);
      if (score) matched.push(score);
    }

    const companyAverage = average(matched.map((s) => s.clientPct));
    if (companyAverage === null) continue; // no usable statement scores for this dimension
    const benchmarkAverage = average(matched.map((s) => s.benchmarkPct));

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
      // Top achievement: the dimension's highest client-scoring statement,
      // taken from the scores already matched above (no extra calculation).
      topStatement: topByClientPct(matched),
    });
  }

  return insights;
}

/** The statement with the highest client %; ties keep the earliest (deterministic). */
function topByClientPct(matched: StatementScore[]): StatementScore | undefined {
  if (matched.length === 0) return undefined;
  return matched.reduce((best, score) => (score.clientPct > best.clientPct ? score : best), matched[0]);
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

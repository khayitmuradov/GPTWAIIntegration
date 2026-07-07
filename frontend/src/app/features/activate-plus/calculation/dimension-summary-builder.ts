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

/**
 * Permanent accent colour per GPTW dimension, keyed by (lower-cased) name so each
 * of the five dimensions always renders its own unique colour. Everything that
 * reads `insight.color` (dimension cards, score bars, suggestion accents) inherits
 * these. Reuses the app's existing hues — no new palette introduced.
 */
const DIMENSION_PALETTE: Record<string, string> = {
  credibility: '#ff1628', // red
  respect: '#17926a', // green
  fairness: '#8b5cf6', // purple
  pride: '#2f6fed', // blue
  camaraderie: '#f5a524', // orange
};

/** Fallback colours for any extra focus areas beyond the core five (cycled). */
const FALLBACK_COLORS = ['#0ea5e9', '#14b8a6', '#ec4899', '#64748b', '#6366f1'];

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
  let fallbackIndex = 0;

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
      color:
        DIMENSION_PALETTE[title.toLowerCase()] ??
        FALLBACK_COLORS[fallbackIndex++ % FALLBACK_COLORS.length],
      // Top achievement: the dimension's highest client-scoring statement,
      // taken from the scores already matched above (no extra calculation).
      topStatement: topByClientPct(matched),
    });
  }

  return insights;
}

/**
 * Map each statement (by survey number) to the id of the Trust Index dimension
 * (Focus Area) it belongs to — the SAME ids buildDimensionSummaries assigns to its
 * TrustInsights. Lets statement-driven suggestions resolve their parent dimension
 * (and thus inherit its colour). Pure; reuses the Focus Area → survey-number
 * resolution. No percentages are computed here.
 */
export function buildStatementDimensionMap(
  trustIndex: ParsedTrustIndexWorkbook,
): Map<number, string> {
  const textToSurveyNumber = buildTextToSurveyNumber(trustIndex);
  const dimensionByStatement = new Map<number, string>();

  for (const focusArea of trustIndex.focusAreas) {
    const title = cleanDimension(focusArea.dimension);
    if (title === '') continue;
    const id = slug(title);
    for (const text of focusArea.statementTexts) {
      const surveyNumber = textToSurveyNumber.get(normalizeStatementText(text));
      if (surveyNumber !== undefined && !dimensionByStatement.has(surveyNumber)) {
        dimensionByStatement.set(surveyNumber, id);
      }
    }
  }

  return dimensionByStatement;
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

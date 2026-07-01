/**
 * Trust Index company-side calculations. Pure TypeScript — no Angular, no I/O,
 * no side effects. Turns the raw Organization response matrix into per-statement
 * % favourable, and provides the cross-sheet helpers used to group statements
 * into composites.
 *
 * Rule: responses are 1–5 (0 = no answer); favourable = 4 or 5.
 *   statementScore = favourable / total × 100
 * where `total` counts only valid 1–5 responses (no answers are excluded).
 */
import { ParsedTrustIndexWorkbook } from '../import/workbook.models';

/** Likert values treated as favourable. */
export const FAVOURABLE_RESPONSES: ReadonlySet<number> = new Set([4, 5]);
/** Likert values treated as valid (countable) responses. */
export const VALID_RESPONSES: ReadonlySet<number> = new Set([1, 2, 3, 4, 5]);

/** % favourable for one statement, plus the counts it was derived from. */
export interface StatementScore {
  surveyNumber: number;
  favourable: number;
  total: number;
  /** favourable / total × 100 (0–100). */
  score: number;
}

/**
 * Compute % favourable per statement number across every respondent in the
 * Organization matrix. Statements with no valid responses are omitted.
 */
export function computeStatementScores(
  workbook: ParsedTrustIndexWorkbook,
): Map<number, StatementScore> {
  const favourable = new Map<number, number>();
  const total = new Map<number, number>();

  for (const respondent of workbook.organizationResponses) {
    for (const [surveyNumber, response] of respondent.responses) {
      if (!VALID_RESPONSES.has(response)) continue; // 0 / no answer → excluded
      total.set(surveyNumber, (total.get(surveyNumber) ?? 0) + 1);
      if (FAVOURABLE_RESPONSES.has(response)) {
        favourable.set(surveyNumber, (favourable.get(surveyNumber) ?? 0) + 1);
      }
    }
  }

  const scores = new Map<number, StatementScore>();
  for (const [surveyNumber, totalCount] of total) {
    if (totalCount === 0) continue;
    const fav = favourable.get(surveyNumber) ?? 0;
    scores.set(surveyNumber, {
      surveyNumber,
      favourable: fav,
      total: totalCount,
      score: (fav / totalCount) * 100,
    });
  }
  return scores;
}

/**
 * Normalize statement text so the same statement matches across sheets despite
 * curly quotes, casing, whitespace, or a trailing period/ellipsis.
 */
export function normalizeStatementText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/[.…]+$/, '')
    .trim();
}

/** Map normalized statement text → survey number, from the Statements catalogue. */
export function buildTextToSurveyNumber(workbook: ParsedTrustIndexWorkbook): Map<string, number> {
  const map = new Map<string, number>();
  for (const statement of workbook.statements) {
    const key = normalizeStatementText(statement.text);
    if (key !== '' && statement.surveyNumber >= 0 && !map.has(key)) {
      map.set(key, statement.surveyNumber);
    }
  }
  return map;
}

/** Arithmetic mean of a list, or null when the list is empty. */
export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

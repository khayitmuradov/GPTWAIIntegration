/**
 * Statement Score Engine (Activate+ Data Processing Spec, Steps 2–3).
 *
 * Pure TypeScript — no Angular, no services, no I/O, no side effects. Produces
 * the deterministic per-statement scores that drive Activate+: client %
 * favourable, the benchmark %, and the signed delta between them.
 *
 *   ParsedTrustIndexWorkbook + ParsedBenchmarkWorkbook → StatementScore[]
 *
 * Reuses the existing scoring/benchmark helpers so the maths lives in one place
 * (nothing here re-parses or re-implements the favourable/benchmark logic).
 * Statements with no client responses or no benchmark match are skipped (a delta
 * needs both sides).
 */
import { ParsedBenchmarkWorkbook, ParsedTrustIndexWorkbook } from '../import/workbook.models';
import { computeStatementScores } from './trust-index-calculator';
import {
  BenchmarkColumnSelector,
  buildBenchmarkBySurveyOrder,
  resolveBenchmarkColumn,
} from './benchmark-resolver';

/** One statement's client score, benchmark score, and signed delta. */
export interface StatementScore {
  /** Statement survey number (Stmt_survey_num / benchmark Survey Order). */
  stmtNum: number;
  /** Statement text. */
  text: string;
  /** % favourable for the client (4–5 responses / non-zero responses × 100, rounded). */
  clientPct: number;
  /** Pre-aggregated benchmark % favourable (rounded). */
  benchmarkPct: number;
  /** clientPct − benchmarkPct (signed integer). */
  delta: number;
  /** Number of non-zero (valid) responses the client score was derived from. */
  respondentCount: number;
}

export interface StatementScoreOptions {
  /** Which benchmark cohort column to compare against (defaults to the first). */
  benchmark?: BenchmarkColumnSelector;
}

/**
 * Build per-statement scores by joining the client's raw responses to the
 * benchmark values on survey number. Iterates in the Organization header order.
 */
export function buildStatementScores(
  trustIndex: ParsedTrustIndexWorkbook,
  benchmark: ParsedBenchmarkWorkbook,
  options: StatementScoreOptions = {},
): StatementScore[] {
  const clientScores = computeStatementScores(trustIndex);
  const column = resolveBenchmarkColumn(benchmark, options.benchmark ?? {});
  const benchmarkBySurveyOrder = column
    ? buildBenchmarkBySurveyOrder(benchmark, column.index)
    : new Map<number, number>();
  const textByNumber = buildStatementTextMap(trustIndex, benchmark);

  const scores: StatementScore[] = [];
  for (const stmtNum of trustIndex.organizationStatementNumbers) {
    const client = clientScores.get(stmtNum);
    if (!client) continue; // no client responses for this statement
    const benchmarkValue = benchmarkBySurveyOrder.get(stmtNum);
    if (benchmarkValue === undefined) continue; // no benchmark match → skip (delta needs both)

    const clientPct = Math.round(client.score);
    const benchmarkPct = Math.round(benchmarkValue);
    scores.push({
      stmtNum,
      text: textByNumber.get(stmtNum) ?? '',
      clientPct,
      benchmarkPct,
      delta: clientPct - benchmarkPct,
      respondentCount: client.total,
    });
  }
  return scores;
}

/** Survey number → statement text (Trust Index Statements first, benchmark as fallback). */
function buildStatementTextMap(
  trustIndex: ParsedTrustIndexWorkbook,
  benchmark: ParsedBenchmarkWorkbook,
): Map<number, string> {
  const map = new Map<number, string>();
  for (const statement of trustIndex.statements) {
    if (statement.surveyNumber >= 0 && statement.text && !map.has(statement.surveyNumber)) {
      map.set(statement.surveyNumber, statement.text);
    }
  }
  for (const row of benchmark.statements) {
    if (row.surveyOrder >= 0 && row.statementText && !map.has(row.surveyOrder)) {
      map.set(row.surveyOrder, row.statementText);
    }
  }
  return map;
}

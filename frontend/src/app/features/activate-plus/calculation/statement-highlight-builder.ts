/**
 * Statement highlight builder. Pure TypeScript — no Angular, no services, no
 * I/O, no side effects, no randomness. Derives ranked statement highlights from
 * the single source of statement maths (StatementScore[]).
 *
 *   StatementScore[] → StatementHighlights
 *
 * Sorting is non-mutating (operates on copies) and deterministic.
 */
import { StatementScore } from './statement-score-builder';

/** Ranked slices of statement scores for later surfacing. */
export interface StatementHighlights {
  /** Highest client % favourable first (top 15). */
  strongestStatements: StatementScore[];
  /** Lowest client % favourable first (bottom 15). */
  biggestOpportunities: StatementScore[];
  /** Largest positive client-vs-benchmark delta first; only delta > 0 (top 15). */
  biggestPositiveGaps: StatementScore[];
}

const TOP_N = 15;

export function buildStatementHighlights(statementScores: StatementScore[]): StatementHighlights {
  const strongestStatements = [...statementScores]
    .sort((a, b) => b.clientPct - a.clientPct)
    .slice(0, TOP_N);

  const biggestOpportunities = [...statementScores]
    .sort((a, b) => a.clientPct - b.clientPct)
    .slice(0, TOP_N);

  const biggestPositiveGaps = [...statementScores]
    .filter((s) => s.delta > 0)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, TOP_N);

  return { strongestStatements, biggestOpportunities, biggestPositiveGaps };
}

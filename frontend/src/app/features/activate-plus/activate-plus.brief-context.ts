/**
 * Enriched-brief context builder. Pure TypeScript — no Angular, no services, no
 * I/O, no component state. Turns the imported workbooks into the supporting
 * evidence woven into the Create Post brief (top strengths / bottom
 * opportunities, respondent count, benchmark label).
 *
 * It reuses the existing statement mapping + benchmark resolution (nothing is
 * re-parsed or re-implemented). Per-statement scores are read from the SAME
 * source as the displayed insight — benchmark percentages in prototype mode —
 * so the strengths/opportunities are internally consistent with the composite
 * score shown on the card and in the brief.
 */
import { ParsedBenchmarkWorkbook, ParsedTrustIndexWorkbook } from './import/workbook.models';
import { TrustInsight } from './activate-plus.models';
import { buildTextToSurveyNumber, normalizeStatementText } from './calculation/trust-index-calculator';
import {
  BenchmarkColumnSelector,
  buildBenchmarkBySurveyOrder,
  resolveBenchmarkColumn,
} from './calculation/benchmark-resolver';

/** One statement with its score, used for strengths/opportunities. */
export interface StatementEvidence {
  surveyNumber: number;
  text: string;
  score: number;
}

/** Supporting evidence for the selected insight, derived from imported data. */
export interface BriefContext {
  strengths: StatementEvidence[];
  opportunities: StatementEvidence[];
  respondentCount: number | null;
  benchmarkLabel: string | null;
}

export interface BriefContextOptions {
  benchmark?: BenchmarkColumnSelector;
  topCount?: number;
  bottomCount?: number;
}

/**
 * Build supporting evidence for the selected insight from the imported
 * workbooks, or null when it cannot be derived (no matching Focus Area, or no
 * per-statement scores resolved). Deterministic.
 */
export function buildBriefContext(
  insight: TrustInsight,
  trustIndex: ParsedTrustIndexWorkbook,
  benchmark: ParsedBenchmarkWorkbook,
  options: BriefContextOptions = {},
): BriefContext | null {
  const topCount = options.topCount ?? 3;
  const bottomCount = options.bottomCount ?? 2;

  // Match the insight back to its Focus Area by its canonical id (slug of the
  // cleaned dimension) — the exact identity the insight was built with. Evidence
  // is then drawn ONLY from this Focus Area's own statements, so the score and
  // the evidence always describe the same culture dimension.
  const focusArea = trustIndex.focusAreas.find(
    (fa) => slug(cleanDimension(fa.dimension)) === insight.id,
  );
  if (!focusArea) return null;

  const textToSurveyNumber = buildTextToSurveyNumber(trustIndex);
  const column = resolveBenchmarkColumn(benchmark, options.benchmark ?? {});
  const scoreBySurveyNumber = column
    ? buildBenchmarkBySurveyOrder(benchmark, column.index)
    : new Map<number, number>();

  // Resolve each Focus Area statement → survey number → score (keep readable text).
  const evidence: StatementEvidence[] = [];
  const seen = new Set<number>();
  for (const text of focusArea.statementTexts) {
    const surveyNumber = textToSurveyNumber.get(normalizeStatementText(text));
    if (surveyNumber === undefined || seen.has(surveyNumber)) continue;
    const score = scoreBySurveyNumber.get(surveyNumber);
    if (score === undefined) continue;
    seen.add(surveyNumber);
    evidence.push({ surveyNumber, text: text.trim(), score });
  }
  if (evidence.length === 0) return null;

  const strengths = [...evidence].sort((a, b) => b.score - a.score).slice(0, topCount);
  const strengthIds = new Set(strengths.map((e) => e.surveyNumber));
  const opportunities = [...evidence]
    .sort((a, b) => a.score - b.score)
    .filter((e) => !strengthIds.has(e.surveyNumber))
    .slice(0, bottomCount);

  return {
    strengths,
    opportunities,
    respondentCount: trustIndex.organizationResponses.length || null,
    benchmarkLabel: column?.label ?? null,
  };
}

/** Format one evidence line, e.g. "92% — I'm proud to tell others I work here." */
export function formatEvidenceLine(evidence: StatementEvidence): string {
  return `${Math.round(evidence.score)}% — ${evidence.text}`;
}

/** Strip leading/trailing FocusArea markers (matches the insight builders). */
function cleanDimension(dimension: string): string {
  return dimension.replace(/^[*\s]+/, '').replace(/[*\s]+$/, '').trim();
}

/** Stable id slug from a composite title (matches the insight builders). */
function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Benchmark-side resolution. Pure TypeScript — no Angular, no I/O, no side
 * effects. Picks which benchmark cohort column to compare against and exposes
 * its pre-computed favourable % per statement (keyed by survey order, which
 * equals the Trust Index statement's survey number).
 *
 * No averaging happens here beyond the lookup map — composite averaging lives in
 * the orchestrator so company and benchmark use identical logic.
 */
import { BenchmarkColumn, ParsedBenchmarkWorkbook } from '../import/workbook.models';

/** How to choose the benchmark cohort column to compare against. */
export interface BenchmarkColumnSelector {
  /** Match a cohort by its label (e.g. /best workplaces/i). Tried first. */
  label?: RegExp;
  /** Otherwise, the 0-based value-column index (defaults to 0). */
  index?: number;
}

/**
 * Resolve the benchmark cohort column to use. Tries a label match first, then a
 * specific index, then falls back to the first column. Null when there are none.
 */
export function resolveBenchmarkColumn(
  workbook: ParsedBenchmarkWorkbook,
  selector: BenchmarkColumnSelector = {},
): BenchmarkColumn | null {
  if (workbook.columns.length === 0) return null;
  if (selector.label) {
    const byLabel = workbook.columns.find((column) => selector.label!.test(column.label));
    if (byLabel) return byLabel;
  }
  if (selector.index !== undefined) {
    return workbook.columns[selector.index] ?? null;
  }
  return workbook.columns[0];
}

/**
 * Build survey order → benchmark favourable % for one cohort column. Survey
 * order is the cross-workbook join key (== Trust Index statement survey number).
 */
export function buildBenchmarkBySurveyOrder(
  workbook: ParsedBenchmarkWorkbook,
  columnIndex: number,
): Map<number, number> {
  const map = new Map<number, number>();
  for (const row of workbook.statements) {
    if (row.surveyOrder < 0) continue;
    const value = row.values[columnIndex];
    if (value !== null && value !== undefined && !map.has(row.surveyOrder)) {
      map.set(row.surveyOrder, value);
    }
  }
  return map;
}

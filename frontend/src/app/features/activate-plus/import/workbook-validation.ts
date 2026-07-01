/**
 * Structural validation for the Activate+ workbooks. Checks ONLY shape —
 * readability, expected worksheets present, worksheets not empty — and never
 * business rules (no percentage/score checks). Failures surface as a
 * WorkbookValidationError carrying a user-friendly message.
 */
import { WorkbookCell, WorkbookSheet } from './xlsx-reader';

/** A structural problem found while reading a workbook (message is user-facing). */
export class WorkbookValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorkbookValidationError';
  }
}

/** Worksheets the Trust Index workbook must contain to be usable. */
const TRUST_INDEX_REQUIRED_SHEETS = ['Statements', 'Organization'] as const;

/** Find a worksheet by case-insensitive, trimmed name. */
export function findSheet(sheets: WorkbookSheet[], name: string): WorkbookSheet | undefined {
  const target = name.trim().toLowerCase();
  return sheets.find((s) => s.name.trim().toLowerCase() === target);
}

/** Find the first worksheet whose name matches a pattern. */
export function findSheetByPattern(
  sheets: WorkbookSheet[],
  pattern: RegExp,
): WorkbookSheet | undefined {
  return sheets.find((s) => pattern.test(s.name));
}

/** Rows that contain at least one non-empty cell. */
export function nonEmptyRows(sheet: WorkbookSheet): WorkbookCell[][] {
  return sheet.rows.filter((row) => row.some((cell) => cell !== null && cell !== ''));
}

/**
 * Validate the Trust Index workbook structure. Requires the Statements and
 * Organization worksheets to be present and to hold at least a header + one
 * data row. Throws WorkbookValidationError otherwise.
 */
export function validateTrustIndexSheets(sheets: WorkbookSheet[]): void {
  if (sheets.length === 0) {
    throw new WorkbookValidationError('The Trust Index workbook has no worksheets.');
  }
  for (const name of TRUST_INDEX_REQUIRED_SHEETS) {
    const sheet = findSheet(sheets, name);
    if (!sheet) {
      throw new WorkbookValidationError(
        `The Trust Index workbook is missing the “${name}” worksheet.`,
      );
    }
    if (nonEmptyRows(sheet).length < 2) {
      throw new WorkbookValidationError(`The Trust Index “${name}” worksheet is empty.`);
    }
  }
}

/**
 * Resolve which worksheet in the Benchmark workbook holds the benchmark data.
 * Prefers a sheet whose name looks like a benchmark sheet, else the first
 * non-empty sheet. Throws if none is usable.
 */
export function resolveBenchmarkSheet(sheets: WorkbookSheet[]): WorkbookSheet {
  if (sheets.length === 0) {
    throw new WorkbookValidationError('The Benchmark workbook has no worksheets.');
  }
  const byName = findSheetByPattern(sheets, /bms|benchmark|combined/i);
  const sheet = byName ?? sheets.find((s) => nonEmptyRows(s).length > 0);
  if (!sheet) {
    throw new WorkbookValidationError('The Benchmark workbook has no readable data.');
  }
  return sheet;
}

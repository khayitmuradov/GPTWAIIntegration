/**
 * Benchmark workbook parser: File (.xlsx) → ParsedBenchmarkWorkbook.
 *
 * The benchmark sheet has a multi-row header band, then statement rows:
 * col A = Survey Order, B = Report Order, C = statement text, D… = pre-computed
 * favorable % per benchmark cohort. The data band is detected by the first row
 * whose first column is numeric, so the header height is not hard-coded.
 * Strictly structural — percentages are carried through verbatim, never computed.
 */
import { readWorkbookSheets, WorkbookCell, WorkbookSheet } from './xlsx-reader';
import { resolveBenchmarkSheet, WorkbookValidationError } from './workbook-validation';
import { cellAt, cellNumber, cellText } from './cell.util';
import {
  BenchmarkColumn,
  BenchmarkStatementRow,
  ParsedBenchmarkWorkbook,
} from './workbook.models';

/** Column layout of the statement rows. */
const SURVEY_ORDER_COL = 0;
const REPORT_ORDER_COL = 1;
const STATEMENT_TEXT_COL = 2;
const FIRST_VALUE_COL = 3;

export async function parseBenchmarkWorkbook(file: File): Promise<ParsedBenchmarkWorkbook> {
  let sheets: WorkbookSheet[];
  try {
    sheets = await readWorkbookSheets(file);
  } catch {
    throw new WorkbookValidationError(
      'We couldn’t read the Benchmark workbook. Make sure it’s a valid .xlsx file.',
    );
  }

  const sheet = resolveBenchmarkSheet(sheets);
  const rows = sheet.rows;

  // Data band starts at the first row with a numeric Survey Order + statement text.
  const dataStart = rows.findIndex(
    (row) =>
      cellNumber(cellAt(row, SURVEY_ORDER_COL)) !== null &&
      cellText(cellAt(row, STATEMENT_TEXT_COL)) !== '',
  );
  if (dataStart === -1) {
    throw new WorkbookValidationError('The Benchmark worksheet has no statement rows.');
  }

  // Number of benchmark value columns = widest data row beyond the fixed columns.
  let valueColumnCount = 0;
  for (let r = dataStart; r < rows.length; r++) {
    valueColumnCount = Math.max(valueColumnCount, rows[r].length - FIRST_VALUE_COL);
  }
  if (valueColumnCount <= 0) {
    throw new WorkbookValidationError('The Benchmark worksheet has no benchmark value columns.');
  }

  const labels = extractColumnLabels(rows, dataStart, valueColumnCount);
  const responseCounts = extractResponseCounts(rows, dataStart, valueColumnCount);
  const columns: BenchmarkColumn[] = [];
  for (let i = 0; i < valueColumnCount; i++) {
    columns.push({
      index: i,
      label: labels[i] || `Benchmark ${i + 1}`,
      responseCount: responseCounts[i],
    });
  }

  const statements: BenchmarkStatementRow[] = [];
  for (let r = dataStart; r < rows.length; r++) {
    const row = rows[r];
    const surveyOrder = cellNumber(cellAt(row, SURVEY_ORDER_COL));
    const statementText = cellText(cellAt(row, STATEMENT_TEXT_COL));
    if (surveyOrder === null && statementText === '') continue; // skip trailing blanks
    const values: (number | null)[] = [];
    for (let i = 0; i < valueColumnCount; i++) {
      values.push(cellNumber(cellAt(row, FIRST_VALUE_COL + i)));
    }
    statements.push({
      surveyOrder: surveyOrder ?? -1,
      reportOrder: cellNumber(cellAt(row, REPORT_ORDER_COL)),
      statementText,
      values,
    });
  }

  return {
    fileName: file.name,
    sheetName: sheet.name,
    region: cellText(cellAt(rows[0] ?? [], 0)) || null,
    columns,
    statements,
  };
}

/**
 * Cohort labels live in the header band. Pick the header row with the most
 * text (non-numeric) cells across the value columns — that's the names row.
 */
function extractColumnLabels(
  rows: WorkbookCell[][],
  dataStart: number,
  count: number,
): string[] {
  let best: string[] = [];
  let bestScore = -1;
  for (let r = 0; r < dataStart; r++) {
    const row = rows[r] ?? [];
    const labels: string[] = [];
    let score = 0;
    for (let i = 0; i < count; i++) {
      const cell = cellAt(row, FIRST_VALUE_COL + i);
      const text = cellText(cell);
      labels.push(text);
      if (text !== '' && cellNumber(cell) === null) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      best = labels;
    }
  }
  return best;
}

/**
 * Response counts sit on the header row whose label column reads "Number of
 * Responses"; its value columns hold the per-cohort counts.
 */
function extractResponseCounts(
  rows: WorkbookCell[][],
  dataStart: number,
  count: number,
): (number | null)[] {
  for (let r = 0; r < dataStart; r++) {
    const row = rows[r] ?? [];
    const label = cellText(cellAt(row, STATEMENT_TEXT_COL));
    if (/responses/i.test(label)) {
      const counts: (number | null)[] = [];
      for (let i = 0; i < count; i++) counts.push(cellNumber(cellAt(row, FIRST_VALUE_COL + i)));
      return counts;
    }
  }
  return new Array<number | null>(count).fill(null);
}

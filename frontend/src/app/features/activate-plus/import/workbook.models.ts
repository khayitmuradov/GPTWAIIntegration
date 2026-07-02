/**
 * Strongly-typed models for the two Activate+ workbooks. These mirror the rows
 * as imported — verbatim, with NO aggregation, percentages, or composite scores
 * (those belong to a later phase). Raw Likert responses and pre-computed
 * benchmark percentages are carried through exactly as the sheets provide them.
 */

// ----------------------------- Trust Index workbook -----------------------------

/** "Client Info" sheet — basic company identity (best-effort; optional sheet). */
export interface TrustIndexClientInfo {
  clientId: string | null;
  clientName: string | null;
}

/** One row of the "Statements" sheet (the survey statement catalogue). */
export interface TrustIndexStatement {
  /** Stmt_survey_num — the statement's survey number / order. */
  surveyNumber: number;
  text: string;
  /** Statement type, e.g. "Core Statement", "Demographic", "Open-Ended". */
  type: string;
  /** ItemId (GUID) — stable cross-sheet identifier. */
  itemId: string;
}

/** One respondent's raw answers from the "Organization" matrix. */
export interface TrustIndexRespondentRow {
  respondentId: string;
  /** statement number → raw Likert response (1–5; 0 = no answer). Verbatim. */
  responses: ReadonlyMap<number, number>;
}

/** One column of the "FocusAreas" sheet: a dimension/index and its statements. */
export interface TrustIndexFocusArea {
  dimension: string;
  statementTexts: string[];
}

/** The parsed Trust Index workbook (structure + raw rows). */
export interface ParsedTrustIndexWorkbook {
  fileName: string;
  sheetNames: string[];
  client: TrustIndexClientInfo;
  statements: TrustIndexStatement[];
  /** Statement-number column order read from the Organization header row. */
  organizationStatementNumbers: number[];
  organizationResponses: TrustIndexRespondentRow[];
  focusAreas: TrustIndexFocusArea[];
}

// ------------------------------ Benchmark workbook ------------------------------

/** One benchmark cohort (a value column in the benchmark sheet). */
export interface BenchmarkColumn {
  /** 0-based position within the benchmark value columns. */
  index: number;
  label: string;
  responseCount: number | null;
}

/** One statement row of the benchmark sheet, with its per-cohort percentages. */
export interface BenchmarkStatementRow {
  surveyOrder: number;
  reportOrder: number | null;
  statementText: string;
  /** Pre-computed favorable % per cohort, aligned to `columns` by index. Verbatim. */
  values: (number | null)[];
}

/** The parsed Benchmark workbook (structure + raw rows). */
export interface ParsedBenchmarkWorkbook {
  fileName: string;
  sheetName: string;
  region: string | null;
  columns: BenchmarkColumn[];
  statements: BenchmarkStatementRow[];
}

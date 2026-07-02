/**
 * Trust Index workbook parser: File (.xlsx) → ParsedTrustIndexWorkbook.
 *
 * Reads the Statements catalogue, the raw Organization response matrix, and
 * (best-effort) Client Info + FocusAreas. Columns are located by header name
 * with positional fallbacks, so minor layout drift does not break parsing.
 * Strictly structural — raw Likert values are carried through verbatim; nothing
 * is aggregated or scored here.
 */
import { readWorkbookSheets, WorkbookSheet } from './xlsx-reader';
import {
  findSheet,
  validateTrustIndexSheets,
  WorkbookValidationError,
} from './workbook-validation';
import { cellAt, cellNumber, cellText, headerIndexer, indexOrFallback } from './cell.util';
import {
  ParsedTrustIndexWorkbook,
  TrustIndexClientInfo,
  TrustIndexFocusArea,
  TrustIndexRespondentRow,
  TrustIndexStatement,
} from './workbook.models';

export async function parseTrustIndexWorkbook(file: File): Promise<ParsedTrustIndexWorkbook> {
  let sheets: WorkbookSheet[];
  try {
    sheets = await readWorkbookSheets(file);
  } catch {
    throw new WorkbookValidationError(
      'We couldn’t read the Trust Index workbook. Make sure it’s a valid .xlsx file.',
    );
  }

  validateTrustIndexSheets(sheets);

  const statementsSheet = findSheet(sheets, 'Statements')!;
  const organizationSheet = findSheet(sheets, 'Organization')!;

  const organization = parseOrganization(organizationSheet);

  return {
    fileName: file.name,
    sheetNames: sheets.map((s) => s.name),
    client: parseClientInfo(findSheet(sheets, 'Client Info')),
    statements: parseStatements(statementsSheet),
    organizationStatementNumbers: organization.statementNumbers,
    organizationResponses: organization.responses,
    focusAreas: parseFocusAreas(findSheet(sheets, 'FocusAreas')),
  };
}

/** "Statements" → catalogue rows (header-driven, positional fallbacks A/B/C/E). */
function parseStatements(sheet: WorkbookSheet): TrustIndexStatement[] {
  const header = sheet.rows[0] ?? [];
  const col = headerIndexer(header);
  const numberCol = indexOrFallback(col(/stmt.*num|survey.*num|statement.*num|^number$/), 0);
  const textCol = indexOrFallback(col(/^text$/, /statement.*text/), 1);
  const typeCol = indexOrFallback(col(/^type$/), 2);
  const itemIdCol = indexOrFallback(col(/item.*id|^itemid$/), 4);

  const statements: TrustIndexStatement[] = [];
  for (let r = 1; r < sheet.rows.length; r++) {
    const row = sheet.rows[r];
    const surveyNumber = cellNumber(cellAt(row, numberCol));
    const text = cellText(cellAt(row, textCol));
    if (surveyNumber === null && text === '') continue; // skip blank rows
    statements.push({
      surveyNumber: surveyNumber ?? -1,
      text,
      type: cellText(cellAt(row, typeCol)),
      itemId: cellText(cellAt(row, itemIdCol)),
    });
  }
  return statements;
}

/**
 * "Organization" → raw respondent × statement matrix. The header row maps each
 * column (from index 1) to a statement number; each later row is one
 * respondent's verbatim Likert answers (0 = no answer).
 */
function parseOrganization(sheet: WorkbookSheet): {
  statementNumbers: number[];
  responses: TrustIndexRespondentRow[];
} {
  const header = sheet.rows[0] ?? [];
  const statementNumbers: number[] = [];
  const columnForStatement: number[] = [];
  for (let c = 1; c < header.length; c++) {
    const num = cellNumber(header[c]);
    if (num !== null) {
      statementNumbers.push(num);
      columnForStatement.push(c);
    }
  }

  const responses: TrustIndexRespondentRow[] = [];
  for (let r = 1; r < sheet.rows.length; r++) {
    const row = sheet.rows[r];
    const respondentId = cellText(cellAt(row, 0));
    if (respondentId === '') continue;
    const map = new Map<number, number>();
    for (let i = 0; i < statementNumbers.length; i++) {
      const value = cellNumber(cellAt(row, columnForStatement[i]));
      if (value !== null) map.set(statementNumbers[i], value);
    }
    responses.push({ respondentId, responses: map });
  }
  return { statementNumbers, responses };
}

/** "Client Info" → company identity (best-effort; sheet is optional). */
function parseClientInfo(sheet: WorkbookSheet | undefined): TrustIndexClientInfo {
  if (!sheet) return { clientId: null, clientName: null };
  const header = sheet.rows[0] ?? [];
  const dataRow = sheet.rows[1] ?? [];
  const col = headerIndexer(header);

  const nameCol = col(/client.*name|company.*name|organi[sz]ation.*name|^name$/);
  const idCol = col(/client.*id|^clientid$/);

  const clientName = (nameCol >= 0 ? cellText(cellAt(dataRow, nameCol)) : '') || cellText(cellAt(dataRow, 1));
  const clientId = (idCol >= 0 ? cellText(cellAt(dataRow, idCol)) : '') || cellText(cellAt(dataRow, 0));

  return {
    clientId: clientId || null,
    clientName: clientName || null,
  };
}

/** "FocusAreas" → one entry per dimension column with its statement texts. */
function parseFocusAreas(sheet: WorkbookSheet | undefined): TrustIndexFocusArea[] {
  if (!sheet) return [];
  const header = sheet.rows[0] ?? [];
  const areas: TrustIndexFocusArea[] = [];
  for (let c = 0; c < header.length; c++) {
    const dimension = cellText(header[c]);
    if (dimension === '') continue;
    const statementTexts: string[] = [];
    for (let r = 1; r < sheet.rows.length; r++) {
      const text = cellText(cellAt(sheet.rows[r], c));
      if (text !== '') statementTexts.push(text);
    }
    areas.push({ dimension, statementTexts });
  }
  return areas;
}

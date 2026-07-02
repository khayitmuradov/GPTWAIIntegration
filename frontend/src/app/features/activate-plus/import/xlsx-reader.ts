/**
 * Low-level XLSX reader — the single boundary between Activate+ and the
 * `read-excel-file` library. Loads the library lazily (dynamic import) so it is
 * only fetched when the user actually imports, and returns each worksheet as a
 * simple name + cell grid. No parsing or validation happens here.
 */

/** A single worksheet cell value, normalized for the rest of the import layer. */
export type WorkbookCell = string | number | boolean | Date | null;

/** One worksheet: its name plus a row-major grid of cells. */
export interface WorkbookSheet {
  name: string;
  rows: WorkbookCell[][];
}

/**
 * Read every worksheet of an .xlsx File into name + grid form. Throws if the
 * file cannot be read as a workbook (the caller turns this into a friendly
 * validation error).
 */
export async function readWorkbookSheets(file: File): Promise<WorkbookSheet[]> {
  const { default: readXlsxFile } = await import('read-excel-file/browser');
  const sheets = await readXlsxFile(file);
  // Single boundary cast: read-excel-file types date cells as `typeof Date`,
  // but at runtime they are Date instances — normalize the grid to WorkbookCell.
  return sheets.map((s) => ({ name: s.sheet, rows: s.data as unknown as WorkbookCell[][] }));
}

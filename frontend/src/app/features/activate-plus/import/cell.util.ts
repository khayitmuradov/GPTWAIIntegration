/** Small, pure cell-access helpers shared by the workbook parsers. */
import { WorkbookCell } from './xlsx-reader';

/** Safe positional cell access — returns null when the index is out of range. */
export function cellAt(row: WorkbookCell[], index: number): WorkbookCell {
  return index >= 0 && index < row.length ? row[index] : null;
}

/** Trimmed string form of a cell ('' for empty; ISO string for dates). */
export function cellText(cell: WorkbookCell): string {
  if (cell === null) return '';
  if (cell instanceof Date) return cell.toISOString();
  return String(cell).trim();
}

/** Numeric form of a cell, or null when it is not a finite number. */
export function cellNumber(cell: WorkbookCell): number | null {
  if (typeof cell === 'number') return Number.isFinite(cell) ? cell : null;
  if (typeof cell === 'string' && cell.trim() !== '') {
    const parsed = Number(cell);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Build a header-name → column-index finder over a header row. Returns the
 * index of the first column whose (lower-cased) label matches one of the given
 * patterns, or -1 if none match.
 */
export function headerIndexer(header: WorkbookCell[]): (...patterns: RegExp[]) => number {
  const labels = header.map((cell) => cellText(cell).toLowerCase());
  return (...patterns: RegExp[]) => {
    for (const pattern of patterns) {
      const idx = labels.findIndex((label) => pattern.test(label));
      if (idx !== -1) return idx;
    }
    return -1;
  };
}

/** Pick the matched index when valid, else a positional fallback. */
export function indexOrFallback(matchedIndex: number, fallback: number): number {
  return matchedIndex >= 0 ? matchedIndex : fallback;
}

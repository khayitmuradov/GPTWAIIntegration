import { Injectable } from '@angular/core';
import { parseTrustIndexWorkbook } from './trust-index.parser';
import { parseBenchmarkWorkbook } from './benchmark.parser';
import { ParsedBenchmarkWorkbook, ParsedTrustIndexWorkbook } from './workbook.models';

/**
 * Activate+ import orchestrator. Thin DI seam over the pure parser functions so
 * components depend on an injectable (and it can be mocked in tests). It reads
 * and structurally validates the workbooks only — no scoring, no persistence,
 * no backend.
 */
@Injectable({ providedIn: 'root' })
export class ActivatePlusImportService {
  parseTrustIndex(file: File): Promise<ParsedTrustIndexWorkbook> {
    return parseTrustIndexWorkbook(file);
  }

  parseBenchmark(file: File): Promise<ParsedBenchmarkWorkbook> {
    return parseBenchmarkWorkbook(file);
  }
}

import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Icon, IconName } from '../../../shared/ui/icon/icon';
import { Button } from '../../../shared/ui/button/button';
import { WorkbookUploadField } from '../workbook-upload-field/workbook-upload-field';

/** Which workbook slot a selection change applies to. */
export type WorkbookSlot = 'trustIndex' | 'benchmark';

/** A change to one workbook slot (`file` is null when the slot is cleared). */
export interface WorkbookSelection {
  slot: WorkbookSlot;
  file: File | null;
}

/**
 * Activate+ "Import Data" panel: two labeled .xlsx slots (Trust Index +
 * Benchmark) plus a readiness line. Presentational — the page owns the selected
 * File state and validates the extension; this panel only renders and emits
 * slot changes. It deliberately knows nothing beyond the two files and whether
 * both are ready.
 */
@Component({
  selector: 'app-import-data-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, Button, WorkbookUploadField],
  templateUrl: './import-data-panel.html',
  styleUrl: './import-data-panel.scss',
})
export class ImportDataPanel {
  readonly trustIndexFile = input<File | null>(null);
  readonly benchmarkFile = input<File | null>(null);
  /** True while the workbooks are being read/validated. */
  readonly parsing = input(false);
  /** True once both workbooks have been parsed + structurally validated. */
  readonly parsed = input(false);
  /** Compact "Imported data" card shown alongside the results (post-import). */
  readonly compact = input(false);

  /** Selected brand guidelines PDF (owned by the page). */
  readonly brandFile = input<File | null>(null);
  /** True while the brand PDF is being extracted. */
  readonly brandExtracting = input(false);

  /** Emitted whenever a slot is picked or cleared. */
  readonly workbookChange = output<WorkbookSelection>();
  /** Emitted when the user asks to import (`import` is reserved, hence the name). */
  readonly startImport = output<void>();
  /** Brand PDF picked / cleared, and the "enter manually" request. */
  readonly brandPicked = output<File>();
  readonly brandCleared = output<void>();
  readonly enterManual = output<void>();

  /** Both workbooks chosen — the only readiness the UI needs to know. */
  protected readonly readyToImport = computed(
    () => !!this.trustIndexFile() && !!this.benchmarkFile(),
  );

  protected readonly statusIcon = computed<IconName>(() =>
    this.parsed() || this.readyToImport() ? 'check' : 'alert',
  );

  protected readonly statusText = computed(() => {
    if (this.parsed()) return 'Workbooks imported and validated.';
    if (this.readyToImport()) return 'Ready to import — both workbooks selected.';
    return 'Select one Trust Index workbook and one Benchmark workbook.';
  });

  protected pick(slot: WorkbookSlot, file: File): void {
    this.workbookChange.emit({ slot, file });
  }

  protected clear(slot: WorkbookSlot): void {
    this.workbookChange.emit({ slot, file: null });
  }
}

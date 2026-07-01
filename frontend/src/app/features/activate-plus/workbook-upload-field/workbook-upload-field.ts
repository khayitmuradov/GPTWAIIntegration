import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Icon } from '../../../shared/ui/icon/icon';

/**
 * Single labeled workbook (.xlsx) upload slot. Presentational: drag-and-drop or
 * click to choose, shows the selected filename with Replace / Remove. Emits the
 * raw File and lets the parent validate + own the selection — the same
 * input/output contract as the workspace VideoUpload component.
 */
@Component({
  selector: 'app-workbook-upload-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  templateUrl: './workbook-upload-field.html',
  styleUrl: './workbook-upload-field.scss',
})
export class WorkbookUploadField {
  /** Slot label, e.g. "Trust Index workbook". */
  readonly label = input.required<string>();
  /** Small hint shown in the empty drop zone. */
  readonly hint = input('XLSX workbook');
  /** Currently selected file (owned by the parent). */
  readonly file = input<File | null>(null);
  readonly accept = input(
    '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );

  /** Emitted with the raw File; the parent validates the extension. */
  readonly picked = output<File>();
  readonly cleared = output<void>();

  protected readonly dragOver = signal(false);
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  protected openPicker(): void {
    this.fileInput()?.nativeElement.click();
  }

  protected onSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = ''; // allow re-picking the same file
    if (f) this.picked.emit(f);
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  protected onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    const f = event.dataTransfer?.files?.[0];
    if (f) this.picked.emit(f);
  }

  protected remove(): void {
    this.cleared.emit();
  }

  protected sizeLabel(f: File): string {
    const mb = f.size / (1024 * 1024);
    return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(f.size / 1024))} KB`;
  }
}

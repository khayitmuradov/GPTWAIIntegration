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

/** Compact drag-and-drop / click video uploader for the video-edit flow. */
@Component({
  selector: 'app-video-upload',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  templateUrl: './video-upload.html',
  styleUrl: './video-upload.scss',
})
export class VideoUpload {
  readonly file = input<File | null>(null);
  readonly detectedAspect = input<string | null>(null);
  readonly accept = input('.mp4,.mov,.webm,video/mp4,video/quicktime,video/webm');

  /** Emitted with the raw File; the parent validates type/size. */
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
    input.value = '';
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

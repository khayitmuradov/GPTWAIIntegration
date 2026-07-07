import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Button } from '../../shared/ui/button/button';
import { Icon } from '../../shared/ui/icon/icon';
import { Spinner } from '../../shared/ui/spinner/spinner';
import { BrandGuidelinesApiService } from '../../core/api/brand-guidelines-api.service';
import { BrandGuidelines } from '../../core/models/brand-guidelines.models';
import { ToastService } from '../../core/services/toast.service';

/**
 * Create Post "Brand Guidelines" card: upload / replace / remove a single PDF and
 * show its metadata. Phase 1 MVP — storage only, no parsing and no AI. Fully
 * independent of the composer and the generation flows.
 */
@Component({
  selector: 'app-brand-guidelines-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, Button, Icon, Spinner],
  templateUrl: './brand-guidelines-card.html',
  styleUrl: './brand-guidelines-card.scss',
})
export class BrandGuidelinesCard implements OnInit {
  private readonly api = inject(BrandGuidelinesApiService);
  private readonly toast = inject(ToastService);

  /** Current stored guidelines, or null when none is uploaded. */
  protected readonly current = signal<BrandGuidelines | null>(null);
  /** True while an upload or delete is in flight. */
  protected readonly busy = signal(false);

  ngOnInit(): void {
    this.refresh();
  }

  /** Load the current metadata (errors are surfaced by the global interceptor). */
  private refresh(): void {
    this.api.get().subscribe({
      next: (meta) => this.current.set(meta),
      error: () => {},
    });
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = ''; // allow re-picking the same file
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      this.toast.error('Unsupported file', 'Please choose a .pdf file.');
      return;
    }

    this.busy.set(true);
    this.api.upload(file).subscribe({
      next: (meta) => {
        this.current.set(meta);
        this.busy.set(false);
        this.toast.success('Brand guidelines uploaded', meta.fileName);
      },
      error: () => this.busy.set(false),
    });
  }

  protected remove(): void {
    this.busy.set(true);
    this.api.remove().subscribe({
      next: () => {
        this.current.set(null);
        this.busy.set(false);
      },
      error: () => this.busy.set(false),
    });
  }
}

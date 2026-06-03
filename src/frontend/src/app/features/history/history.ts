import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { HistoryApiService } from '../../core/api/history-api.service';
import { GenerationRecord, TextRecord } from '../../core/models/history.models';
import { PROVIDER_LIST } from '../../core/api/api.config';
import { WorkspaceStore } from '../../core/services/workspace-store';
import { Button } from '../../shared/ui/button/button';
import { Icon } from '../../shared/ui/icon/icon';
import { Spinner } from '../../shared/ui/spinner/spinner';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { HistoryTable } from './history-table/history-table';
import { TextHistoryTable } from './text-history-table/text-history-table';

type HistoryTab = 'images' | 'texts';
type ProviderFilter = 'all' | string;

@Component({
  selector: 'app-history',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Button, Icon, Spinner, EmptyState, HistoryTable, TextHistoryTable],
  templateUrl: './history.html',
  styleUrl: './history.scss',
})
export class History {
  private readonly api = inject(HistoryApiService);
  private readonly router = inject(Router);
  private readonly store = inject(WorkspaceStore);

  protected readonly providers = PROVIDER_LIST;

  protected readonly tab = signal<HistoryTab>('images');
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly imageRecords = signal<GenerationRecord[]>([]);
  protected readonly textRecords = signal<TextRecord[]>([]);

  // Filter state
  protected readonly search = signal('');
  protected readonly providerFilter = signal<ProviderFilter>('all');

  protected readonly filteredImages = computed(() => {
    const term = this.search().trim().toLowerCase();
    const provider = this.providerFilter();
    return this.imageRecords().filter((r) => {
      const matchesProvider = provider === 'all' || r.provider === provider;
      const matchesTerm = !term || r.prompt.toLowerCase().includes(term);
      return matchesProvider && matchesTerm;
    });
  });

  protected readonly filteredTexts = computed(() => {
    const term = this.search().trim().toLowerCase();
    return this.textRecords().filter(
      (r) => !term || r.prompt.toLowerCase().includes(term) || r.generatedText.toLowerCase().includes(term),
    );
  });

  // Summary metrics for the active tab — filtered by the selected provider (images).
  protected readonly stats = computed(() => {
    const provider = this.providerFilter();
    const list =
      this.tab() === 'images'
        ? this.imageRecords()
            .filter((r) => provider === 'all' || r.provider === provider)
            .map((r) => ({ t: r.generationTimeMs, c: r.estimatedCost }))
        : this.textRecords().map((r) => ({ t: r.generationTimeMs, c: r.estimatedCost }));
    const count = list.length;
    const avgTime = count ? list.reduce((s, r) => s + (r.t || 0), 0) / count : 0;
    const totalCost = list.reduce((s, r) => s + (r.c || 0), 0);
    return {
      count,
      avgTime: avgTime >= 1000 ? `${(avgTime / 1000).toFixed(1)}s` : `${Math.round(avgTime)}ms`,
      totalCost: `$${totalCost.toFixed(4)}`,
    };
  });

  protected readonly activeCount = computed(() =>
    this.tab() === 'images' ? this.filteredImages().length : this.filteredTexts().length,
  );

  protected readonly totalForActiveTab = computed(() =>
    this.tab() === 'images' ? this.imageRecords().length : this.textRecords().length,
  );

  protected readonly isEmpty = computed(
    () => !this.loading() && !this.error() && this.totalForActiveTab() === 0,
  );

  constructor() {
    this.load();
  }

  protected setTab(tab: HistoryTab): void {
    this.tab.set(tab);
  }

  /** Reopen a generation inside the Create Post workspace. */
  protected openImage(record: GenerationRecord): void {
    this.store.loadImageRecord(record);
    this.router.navigate(['/create-post']);
  }

  protected openText(record: TextRecord): void {
    this.store.loadTextRecord(record);
    this.router.navigate(['/create-post']);
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      images: this.api.getHistory(),
      texts: this.api.getTextHistory(),
    }).subscribe({
      next: ({ images, texts }) => {
        this.imageRecords.set(images ?? []);
        this.textRecords.set(texts ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load history. Is the backend running?');
        this.loading.set(false);
      },
    });
  }
}

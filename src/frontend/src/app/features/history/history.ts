import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HistoryApiService } from '../../core/api/history-api.service';
import { GenerationRecord } from '../../core/models/history.models';
import { PROVIDER_LIST } from '../../core/api/api.config';
import { Button } from '../../shared/ui/button/button';
import { Icon } from '../../shared/ui/icon/icon';
import { Spinner } from '../../shared/ui/spinner/spinner';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { HistoryTable } from './history-table/history-table';

type ProviderFilter = 'all' | string;

@Component({
  selector: 'app-history',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Button, Icon, Spinner, EmptyState, HistoryTable],
  templateUrl: './history.html',
  styleUrl: './history.scss',
})
export class History {
  private readonly api = inject(HistoryApiService);

  protected readonly providers = PROVIDER_LIST;

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly records = signal<GenerationRecord[]>([]);

  // Filter state
  protected readonly search = signal('');
  protected readonly providerFilter = signal<ProviderFilter>('all');

  protected readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const provider = this.providerFilter();
    return this.records().filter((r) => {
      const matchesProvider = provider === 'all' || r.provider === provider;
      const matchesTerm = !term || r.prompt.toLowerCase().includes(term);
      return matchesProvider && matchesTerm;
    });
  });

  // Summary metrics
  protected readonly stats = computed(() => {
    const list = this.records();
    const count = list.length;
    const avgTime = count
      ? list.reduce((sum, r) => sum + (r.generationTimeMs || 0), 0) / count
      : 0;
    const totalCost = list.reduce((sum, r) => sum + (r.estimatedCost || 0), 0);
    return {
      count,
      avgTime: avgTime >= 1000 ? `${(avgTime / 1000).toFixed(1)}s` : `${Math.round(avgTime)}ms`,
      totalCost: `$${totalCost.toFixed(4)}`,
    };
  });

  protected readonly isEmpty = computed(
    () => !this.loading() && !this.error() && this.records().length === 0,
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.api.getHistory().subscribe({
      next: (records) => {
        this.records.set(records ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load history. Is the backend running?');
        this.loading.set(false);
      },
    });
  }
}

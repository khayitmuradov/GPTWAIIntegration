import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  CdkDragDrop,
  DragDropModule,
  moveItemInArray,
  transferArrayItem,
} from '@angular/cdk/drag-drop';
import { SocialPostsApiService } from '../../core/api/social-posts-api.service';
import { KANBAN_COLUMNS, KanbanColumnDef, SocialPostItem } from '../../core/models/social-post.models';
import { ToastService } from '../../core/services/toast.service';
import { Button } from '../../shared/ui/button/button';
import { Icon } from '../../shared/ui/icon/icon';
import { Spinner } from '../../shared/ui/spinner/spinner';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { PostCard } from './post-card/post-card';

interface KanbanColumn {
  def: KanbanColumnDef;
  items: SocialPostItem[];
}

@Component({
  selector: 'app-social-posts',
  // Default change detection: CDK drag-drop mutates the bound arrays directly.
  imports: [DragDropModule, Button, Icon, Spinner, EmptyState, PostCard],
  templateUrl: './social-posts.html',
  styleUrl: './social-posts.scss',
})
export class SocialPosts {
  private readonly api = inject(SocialPostsApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly totalCount = signal(0);

  protected readonly board: KanbanColumn[] = KANBAN_COLUMNS.map((def) => ({ def, items: [] }));
  protected readonly listIds = this.board.map((c) => `list-${c.def.key}`);

  // Guards the card click so a drag doesn't also trigger navigation.
  private dragging = false;

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);

    this.api.getAll().subscribe({
      next: (items) => {
        const all = items ?? [];
        this.totalCount.set(all.length);
        this.distribute(all);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Could not load social posts. Is the backend running?');
        this.loading.set(false);
      },
    });
  }

  private distribute(items: SocialPostItem[]): void {
    for (const col of this.board) {
      col.items = [];
    }
    for (const item of items) {
      const col = this.board.find((c) => c.def.status === item.status) ?? this.board[0];
      col.items.push(item);
    }
  }

  protected onDragStarted(): void {
    this.dragging = true;
  }

  protected onDragEnded(): void {
    // Clear after the trailing click that follows a drag has been handled.
    setTimeout(() => (this.dragging = false), 0);
  }

  /** Open the details page (ignored if the interaction was a drag). Videos get their own route. */
  protected open(item: SocialPostItem): void {
    if (this.dragging) {
      return;
    }
    const route = item.type === 'video' ? ['/videos', item.id] : ['/social-posts', item.id];
    this.router.navigate(route);
  }

  protected drop(event: CdkDragDrop<SocialPostItem[]>, target: KanbanColumn): void {
    if (event.previousContainer === event.container) {
      moveItemInArray(event.container.data, event.previousIndex, event.currentIndex);
      return;
    }

    const item = event.previousContainer.data[event.previousIndex];
    const source = event.previousContainer;

    // Optimistic move.
    transferArrayItem(source.data, event.container.data, event.previousIndex, event.currentIndex);

    this.api.updateStatus(item, target.def.status).subscribe({
      next: () => {
        item.status = target.def.status;
      },
      error: () => {
        // Revert to the original column/position (the error interceptor shows the toast).
        const currentIndex = event.container.data.indexOf(item);
        transferArrayItem(event.container.data, source.data, currentIndex, event.previousIndex);
      },
    });
  }
}

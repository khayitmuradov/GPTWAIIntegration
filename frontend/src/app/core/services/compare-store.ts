import { Injectable, signal } from '@angular/core';

export type CompareKind = 'image' | 'video';

/**
 * Memory-only Compare selection state. Survives route navigation (singleton)
 * but resets on a full browser refresh — mirrors WorkspaceStore. Only the
 * selected history IDs are kept; the Compare page resolves them against freshly
 * fetched history, so a deleted item simply drops out of the selection.
 */
@Injectable({ providedIn: 'root' })
export class CompareStore {
  /** Active content type on the Compare page. */
  readonly kind = signal<CompareKind>('image');

  /** Up to two selected image-history IDs (selection order = A, B). */
  readonly selectedImageIds = signal<string[]>([]);

  /** Up to two selected video-history IDs (selection order = A, B). */
  readonly selectedVideoIds = signal<string[]>([]);

  setKind(kind: CompareKind): void {
    this.kind.set(kind);
  }

  /** Toggle an image into/out of the selection (max 2; re-clicking deselects). */
  toggleImage(id: string): void {
    this.selectedImageIds.update((ids) => this.toggle(ids, id));
  }

  /** Toggle a video into/out of the selection (max 2; re-clicking deselects). */
  toggleVideo(id: string): void {
    this.selectedVideoIds.update((ids) => this.toggle(ids, id));
  }

  private toggle(ids: string[], id: string): string[] {
    if (ids.includes(id)) return ids.filter((x) => x !== id);
    if (ids.length >= 2) return ids; // cap at two — never select a third
    return [...ids, id];
  }

  /** Preselect a single image (e.g. from a history/details page) and switch to it. */
  preloadImage(id: string): void {
    this.kind.set('image');
    this.selectedImageIds.set([id]);
  }

  /** Preselect a single video (e.g. from a video-details page) and switch to it. */
  preloadVideo(id: string): void {
    this.kind.set('video');
    this.selectedVideoIds.set([id]);
  }

  clearImages(): void {
    this.selectedImageIds.set([]);
  }

  clearVideos(): void {
    this.selectedVideoIds.set([]);
  }

  clear(): void {
    this.clearImages();
    this.clearVideos();
  }
}

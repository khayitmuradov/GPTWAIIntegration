import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly _toasts = signal<Toast[]>([]);
  /** Read-only view of active toasts for the container component. */
  readonly toasts = this._toasts.asReadonly();

  private seq = 0;

  success(title: string, message?: string): void {
    this.push('success', title, message);
  }

  error(title: string, message?: string): void {
    this.push('error', title, message, 6000);
  }

  info(title: string, message?: string): void {
    this.push('info', title, message);
  }

  dismiss(id: number): void {
    this._toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private push(kind: ToastKind, title: string, message?: string, timeout = 4000): void {
    const id = ++this.seq;
    this._toasts.update((list) => [...list, { id, kind, title, message }]);
    if (timeout > 0) {
      setTimeout(() => this.dismiss(id), timeout);
    }
  }
}

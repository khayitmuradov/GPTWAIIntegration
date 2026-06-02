import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { Icon, IconName } from '../icon/icon';

@Component({
  selector: 'app-toast-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="toasts" role="region" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div class="toast" [attr.data-kind]="t.kind">
          <span class="toast__icon">
            <app-icon [name]="iconFor(t.kind)" [size]="18" />
          </span>
          <div class="toast__body">
            <p class="toast__title">{{ t.title }}</p>
            @if (t.message) {
              <p class="toast__msg">{{ t.message }}</p>
            }
          </div>
          <button class="toast__close" (click)="toast.dismiss(t.id)" aria-label="Dismiss">
            <app-icon name="close" [size]="15" />
          </button>
        </div>
      }
    </div>
  `,
  styleUrl: './toast-container.scss',
})
export class ToastContainer {
  protected readonly toast = inject(ToastService);

  protected iconFor(kind: string): IconName {
    if (kind === 'success') return 'check';
    if (kind === 'error') return 'alert';
    return 'sparkles';
  }
}

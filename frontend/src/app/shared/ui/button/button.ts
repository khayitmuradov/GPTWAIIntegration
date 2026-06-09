import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Spinner } from '../spinner/spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

/**
 * Reusable button. Use the native [disabled] via `disabled` input and show a
 * spinner with `loading`. Content (label / icons) is projected.
 */
@Component({
  selector: 'app-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Spinner],
  template: `
    <button
      [type]="type()"
      [disabled]="disabled() || loading()"
      class="btn"
      [class.full]="full()"
      [attr.data-variant]="variant()"
      [attr.data-size]="size()"
    >
      @if (loading()) {
        <span class="btn__spinner">
          <app-spinner [size]="size() === 'lg' ? 18 : 15" />
        </span>
      }
      <span class="btn__content" [class.hidden]="loading()">
        <ng-content />
      </span>
    </button>
  `,
  styleUrl: './button.scss',
})
export class Button {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly type = input<'button' | 'submit'>('button');
  readonly disabled = input(false);
  readonly loading = input(false);
  readonly full = input(false);
}

import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';

/** Small status / label pill. Optional `color` overrides the dot + accent. */
@Component({
  selector: 'app-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-tone]': 'tone()' },
  template: `
    @if (dot()) {
      <span class="dot" [style.background]="color() || null"></span>
    }
    <ng-content />
  `,
  styleUrl: './badge.scss',
})
export class Badge {
  readonly tone = input<BadgeTone>('neutral');
  readonly dot = input(false);
  /** Explicit dot color (e.g. a provider accent). */
  readonly color = input<string | null>(null);
}

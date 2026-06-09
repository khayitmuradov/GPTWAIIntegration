import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Generic surface container with consistent radius/shadow/border. */
@Component({
  selector: 'app-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-interactive]': 'interactive()' },
  template: `<ng-content />`,
  styles: [
    `
      @use 'variables' as *;

      :host {
        display: block;
        background: var(--bg-surface);
        border: 1px solid var(--border);
        border-radius: $radius-lg;
        box-shadow: var(--shadow-sm);
        padding: var(--card-pad, #{$space-5});
      }
      :host([data-interactive='true']) {
        transition: box-shadow $dur $ease, transform $dur $ease, border-color $dur $ease;
      }
      :host([data-interactive='true']:hover) {
        box-shadow: var(--shadow-md);
        border-color: var(--border-strong);
      }
    `,
  ],
})
export class Card {
  /** Adds hover elevation when present. */
  readonly interactive = input(false);
}

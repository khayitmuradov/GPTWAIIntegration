import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Minimal circular spinner. Inherits `currentColor` for the active arc. */
@Component({
  selector: 'app-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="spinner" [style.width.px]="size()" [style.height.px]="size()"></span>`,
  styles: [
    `
      :host {
        display: inline-flex;
      }
      .spinner {
        display: inline-block;
        border: 2.5px solid color-mix(in srgb, currentColor 25%, transparent);
        border-top-color: currentColor;
        border-radius: 50%;
        animation: spin 0.7s linear infinite;
      }
      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }
    `,
  ],
})
export class Spinner {
  readonly size = input(20);
}

import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';
import { Icon } from '../../../shared/ui/icon/icon';
import { BestStrengthState } from '../../../core/models/best-strength.models';

/**
 * Subtle invitation card shown under the results dashboard: "Would you like to see
 * which statement you scored best on?". Presentational — it renders the request
 * state (idle / loading / error) and emits when the user asks; the store owns the call.
 */
@Component({
  selector: 'app-best-strength-prompt',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, Button, Icon],
  templateUrl: './best-strength-prompt.html',
  styleUrl: './best-strength-prompt.scss',
})
export class BestStrengthPrompt {
  /** Current request status; the card hides itself once the preview is done. */
  readonly status = input.required<BestStrengthState['status']>();

  /** The user asked to see their best statement. */
  readonly show = output<void>();

  protected readonly loading = computed(() => this.status() === 'loading');
  protected readonly failed = computed(() => this.status() === 'error');

  protected readonly question = computed(() =>
    this.failed()
      ? "We couldn't write that preview just now."
      : 'Want to turn your top result into a post worth sharing?',
  );

  protected readonly ctaLabel = computed(() => (this.failed() ? 'Try again' : 'Yes, show me'));
}

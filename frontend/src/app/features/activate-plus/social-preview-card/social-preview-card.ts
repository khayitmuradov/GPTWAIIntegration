import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Card } from '../../../shared/ui/card/card';

/**
 * Social-media image preview mock: avatar, company name, certification label,
 * large score, main statement and a GPTW badge placeholder. All values come
 * from inputs; the avatar/badge are styled placeholders (no real assets).
 */
@Component({
  selector: 'app-social-preview-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card],
  templateUrl: './social-preview-card.html',
  styleUrl: './social-preview-card.scss',
})
export class SocialPreviewCard {
  /** Company name (also drives the avatar initial). */
  readonly companyName = input.required<string>();
  /** Certification label placeholder, e.g. "Certified · 2026". */
  readonly certification = input<string>('');
  /** Headline score, pre-formatted by the caller, e.g. "84%". */
  readonly score = input.required<string>();
  /** Main statement line. */
  readonly statement = input.required<string>();
  /** Text for the badge placeholder. */
  readonly badgeLabel = input<string>('Great Place To Work');
  /** Benchmark name this result is measured against (optional). */
  readonly benchmarkLabel = input<string>('');

  /** First letter of the company name, for the avatar placeholder. */
  protected readonly initial = computed(() => (this.companyName().trim()[0] ?? '').toUpperCase());
}

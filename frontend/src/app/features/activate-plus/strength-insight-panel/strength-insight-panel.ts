import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Card } from '../../../shared/ui/card/card';
import { Button } from '../../../shared/ui/button/button';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { BestStrengthPrompt } from '../best-strength-prompt/best-strength-prompt';
import { BestStrengthState } from '../../../core/models/best-strength.models';
import { TrustInsight } from '../activate-plus.models';
import { StatementScore } from '../calculation/statement-score-builder';

/**
 * Right-column "Strength Insight" panel. Four sections that appear progressively:
 *
 *   1. Header + data summary for the top-performing dimension (no AI, shown on import).
 *   2. The "Yes, show me" invitation (BestStrengthPrompt — logic unchanged).
 *   3. The AI commendation copy (loading / done / error).
 *   4. "Generate Prompt based on this" — starts the existing questionnaire.
 *
 * Presentational: every value arrives via inputs and every intent leaves via outputs.
 * The store owns bestStrengthState, loadBestStrength() and the prompt flow.
 */
@Component({
  selector: 'app-strength-insight-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, Button, Spinner, BestStrengthPrompt],
  templateUrl: './strength-insight-panel.html',
  styleUrl: './strength-insight-panel.scss',
})
export class StrengthInsightPanel {
  /** Company identity for the header. */
  readonly companyName = input.required<string>();
  readonly certification = input<string>('Great Place To Work® Certified');

  /** The top-performing dimension (drives the header score + the data section). */
  readonly bestDimension = input.required<TrustInsight>();
  /** Highest client-scoring statement within that dimension (null when unresolved). */
  readonly topStatement = input<StatementScore | null>(null);
  /** Respondent count from the imported workbook. */
  readonly respondentCount = input<number | null>(null);
  /** True when the shown dimension is also the top-performing one (label only). */
  readonly isBestDimension = input<boolean>(true);

  /** The AI request state; drives sections 3 and 4. */
  readonly status = input.required<BestStrengthState['status']>();
  /** The AI-written commendation, present once status is 'done'. */
  readonly postCopy = input<string | null>(null);

  /** The user asked to see their best statement (section 2). */
  readonly showBestStrength = output<void>();
  /** The user wants to start the prompt questionnaire from this insight (section 4). */
  readonly generatePrompt = output<void>();

  protected readonly initial = computed(() => (this.companyName().trim()[0] ?? '').toUpperCase());
  protected readonly score = computed(() => `${this.bestDimension().companyScore}%`);
  protected readonly dimensionLabel = computed(() =>
    this.isBestDimension() ? 'Top performing dimension' : 'Selected dimension',
  );

  protected readonly isLoading = computed(() => this.status() === 'loading');
  protected readonly isDone = computed(() => this.status() === 'done');
  /** The invitation stays until the copy arrives (it also carries the error retry). */
  protected readonly showInvitation = computed(() => !this.isDone() && !this.isLoading());
}

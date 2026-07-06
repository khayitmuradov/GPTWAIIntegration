import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Button } from '../../../shared/ui/button/button';
import { Icon } from '../../../shared/ui/icon/icon';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { PromptQuestion } from '../prompt-generation.models';

/**
 * Prompt Generation questionnaire — one single-choice question at a time.
 *
 * Presentational: the store owns the questions, answers, step index and
 * completion; this panel renders the current step and emits user intent
 * (select / back / next / finish). No AI, no backend.
 */
@Component({
  selector: 'app-prompt-flow-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button, Icon, Spinner],
  templateUrl: './prompt-flow-panel.html',
  styleUrl: './prompt-flow-panel.scss',
})
export class PromptFlowPanel {
  /** The question currently shown (null when there are none). */
  readonly question = input<PromptQuestion | null>(null);
  /** 0-based index of the current question. */
  readonly stepIndex = input.required<number>();
  readonly stepCount = input.required<number>();
  /** The chosen option id for the current question, or null if unanswered. */
  readonly selectedOptionId = input<string | null>(null);
  readonly isFirst = input.required<boolean>();
  readonly isLast = input.required<boolean>();
  /** True while the prompt is being generated (request in flight). */
  readonly loading = input.required<boolean>();
  /** The generated prompt, shown in place of the questionnaire once it arrives. */
  readonly generatedPrompt = input<string | null>(null);

  /** Emits the chosen option id for the current question. */
  readonly selectOption = output<string>();
  readonly back = output<void>();
  readonly next = output<void>();
  readonly finish = output<void>();
  /** Emitted from the generated-prompt view to hand the prompt off to Create Post. */
  readonly createPost = output<void>();

  /** 1-based step for the progress line ("Question 2 of 4"). */
  protected readonly stepNumber = computed(() => this.stepIndex() + 1);
  /** Next / Finish are enabled only once an option is chosen. */
  protected readonly canProceed = computed(() => !!this.selectedOptionId());
  /** Loading message: fetching questions (no questions yet) vs generating the prompt. */
  protected readonly loadingNote = computed(() =>
    this.stepCount() === 0 ? 'Preparing your questions…' : 'Generating your prompt…',
  );

  protected isSelected(optionId: string): boolean {
    return this.selectedOptionId() === optionId;
  }
}

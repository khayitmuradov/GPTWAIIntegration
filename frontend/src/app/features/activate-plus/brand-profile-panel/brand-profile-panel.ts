import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { BrandProfile, isHexColor } from '../../../core/models/brand-profile.models';
import { Button } from '../../../shared/ui/button/button';
import { Icon } from '../../../shared/ui/icon/icon';

/**
 * Compact review/edit panel for a Brand Profile — shown after extraction (pre-filled),
 * on a 422 (empty, for manual entry), or when editing an active profile. Every field is
 * editable; the primary colour is the only requirement to confirm. Presentational: it
 * emits the edited profile on confirm and lets the store own persistence.
 */
@Component({
  selector: 'app-brand-profile-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button, Icon],
  templateUrl: './brand-profile-panel.html',
  styleUrl: './brand-profile-panel.scss',
})
export class BrandProfilePanel {
  /** The profile under review (extracted, empty for manual, or the active one being edited). */
  readonly profile = input.required<BrandProfile>();

  readonly confirm = output<BrandProfile>();
  readonly skip = output<void>();

  // Editable fields — linkedSignal resets to the input when a new draft is opened,
  // but keeps the user's edits while the same draft is on screen.
  protected readonly brandName = linkedSignal(() => this.profile().brandName ?? '');
  protected readonly primary = linkedSignal(() => this.profile().colors.primary ?? '');
  protected readonly secondary = linkedSignal(() => this.profile().colors.secondary ?? '');
  protected readonly accentsText = linkedSignal(() => this.profile().colors.accents.join(', '));
  protected readonly primaryFont = linkedSignal(() => this.profile().typography.primaryFont ?? '');
  protected readonly styleDescription = linkedSignal(() => this.profile().typography.styleDescription ?? '');
  protected readonly toneText = linkedSignal(() => this.profile().toneOfVoice.join(', '));
  protected readonly imageryStyle = linkedSignal(() => this.profile().imageryStyle ?? '');
  protected readonly avoidText = linkedSignal(() => this.profile().avoid.join('\n'));

  protected readonly accents = computed(() => splitList(this.accentsText(), ','));
  protected readonly toneChips = computed(() => splitList(this.toneText(), ','));
  protected readonly primaryValid = computed(() => isHexColor(this.primary()));
  protected readonly secondaryValid = computed(
    () => this.secondary().trim().length === 0 || isHexColor(this.secondary()),
  );

  protected isHex(value: string): boolean {
    return isHexColor(value);
  }

  protected onConfirm(): void {
    if (!this.primaryValid()) return;
    this.confirm.emit({
      brandName: emptyToNull(this.brandName()),
      colors: {
        primary: this.primary().trim(),
        secondary: this.secondary().trim() ? this.secondary().trim() : null,
        accents: this.accents(),
      },
      typography: {
        primaryFont: emptyToNull(this.primaryFont()),
        styleDescription: this.styleDescription().trim(),
      },
      toneOfVoice: this.toneChips(),
      imageryStyle: this.imageryStyle().trim(),
      avoid: splitList(this.avoidText(), '\n'),
    });
  }
}

/** Split a delimited string into trimmed, non-empty entries. */
function splitList(value: string, separator: string): string[] {
  return value
    .split(separator)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

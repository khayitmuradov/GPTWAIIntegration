import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { GenerateImageResponse } from '../../../core/models/image.models';
import { downloadImage, resolveImageUrl } from '../../../core/services/media.util';
import { PROVIDER_CONFIG } from '../../../core/api/api.config';
import { Badge } from '../../../shared/ui/badge/badge';
import { Button } from '../../../shared/ui/button/button';
import { Icon } from '../../../shared/ui/icon/icon';
import { ModelLabelPipe, ProviderLabelPipe } from '../../../shared/ui/display.pipes';

/** One side of the benchmarking comparison. Presentational. */
@Component({
  selector: 'app-comparison-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Badge, Button, Icon, ProviderLabelPipe, ModelLabelPipe],
  templateUrl: './comparison-card.html',
  styleUrl: './comparison-card.scss',
})
export class ComparisonCard {
  readonly result = input.required<GenerateImageResponse>();
  /** Position label, e.g. "A" / "B". */
  readonly tag = input<string>('');

  protected readonly imageUrl = computed(() => resolveImageUrl(this.result().publicUrl));
  protected readonly imageLoaded = signal(false);
  protected readonly downloading = signal(false);

  protected readonly accent = computed(() => {
    const provider = this.result().provider as keyof typeof PROVIDER_CONFIG;
    return PROVIDER_CONFIG[provider]?.accent ?? 'var(--accent)';
  });

  protected onImageLoad(): void {
    this.imageLoaded.set(true);
  }

  protected async download(): Promise<void> {
    this.downloading.set(true);
    await downloadImage(this.result().publicUrl, this.result().fileName);
    this.downloading.set(false);
  }
}

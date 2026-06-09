import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { GenerateImageResponse } from '../../../core/models/image.models';
import { copyToClipboard, downloadImage, resolveImageUrl } from '../../../core/services/media.util';
import { ToastService } from '../../../core/services/toast.service';
import { Badge } from '../../../shared/ui/badge/badge';
import { Button } from '../../../shared/ui/button/button';
import { Icon } from '../../../shared/ui/icon/icon';
import { ModelLabelPipe, ProviderLabelPipe } from '../../../shared/ui/display.pipes';
import { PROVIDER_CONFIG } from '../../../core/api/api.config';

/** Premium result card: large preview + metadata + download / copy actions. */
@Component({
  selector: 'app-image-result-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Badge, Button, Icon, ProviderLabelPipe, ModelLabelPipe],
  templateUrl: './image-result-card.html',
  styleUrl: './image-result-card.scss',
})
export class ImageResultCard {
  readonly result = input.required<GenerateImageResponse>();

  private readonly toast = inject(ToastService);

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

  protected async copyUrl(): Promise<void> {
    const ok = await copyToClipboard(this.imageUrl());
    ok
      ? this.toast.success('URL copied', 'Image URL is on your clipboard.')
      : this.toast.error('Copy failed');
  }
}

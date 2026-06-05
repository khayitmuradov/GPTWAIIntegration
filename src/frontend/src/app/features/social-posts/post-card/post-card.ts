import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { SocialPostItem } from '../../../core/models/social-post.models';
import { resolveImageUrl } from '../../../core/services/media.util';
import { PROVIDER_CONFIG } from '../../../core/api/api.config';
import { Badge } from '../../../shared/ui/badge/badge';
import { Icon } from '../../../shared/ui/icon/icon';
import { ProviderLabelPipe } from '../../../shared/ui/display.pipes';

/** A single Kanban card — renders an image preview or a text snippet. */
@Component({
  selector: 'app-post-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, Badge, Icon, ProviderLabelPipe],
  templateUrl: './post-card.html',
  styleUrl: './post-card.scss',
})
export class PostCard {
  readonly item = input.required<SocialPostItem>();

  protected readonly imageUrl = computed(() => resolveImageUrl(this.item().imageUrl));
  protected readonly accent = computed(() => {
    const p = this.item().provider as keyof typeof PROVIDER_CONFIG;
    return PROVIDER_CONFIG[p]?.accent ?? 'var(--accent)';
  });
}

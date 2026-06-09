import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SocialPostItem } from '../../../core/models/social-post.models';
import { resolveImageUrl } from '../../../core/services/media.util';
import { ModelLabelPipe } from '../../../shared/ui/display.pipes';
import { Icon } from '../../../shared/ui/icon/icon';

/** A single Kanban card — renders the full generated image, a text snippet, or a video preview. */
@Component({
  selector: 'app-post-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ModelLabelPipe, Icon],
  templateUrl: './post-card.html',
  styleUrl: './post-card.scss',
})
export class PostCard {
  readonly item = input.required<SocialPostItem>();

  protected readonly imageUrl = computed(() => resolveImageUrl(this.item().imageUrl));
  protected readonly videoUrl = computed(() => resolveImageUrl(this.item().videoUrl));
}

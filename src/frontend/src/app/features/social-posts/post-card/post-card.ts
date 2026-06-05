import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SocialPostItem } from '../../../core/models/social-post.models';
import { resolveImageUrl } from '../../../core/services/media.util';
import { ModelLabelPipe } from '../../../shared/ui/display.pipes';

/** A single Kanban card — renders the full generated image or a text snippet. */
@Component({
  selector: 'app-post-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ModelLabelPipe],
  templateUrl: './post-card.html',
  styleUrl: './post-card.scss',
})
export class PostCard {
  readonly item = input.required<SocialPostItem>();

  protected readonly imageUrl = computed(() => resolveImageUrl(this.item().imageUrl));
}

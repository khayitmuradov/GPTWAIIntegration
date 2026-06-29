import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Card } from '../../../shared/ui/card/card';

/**
 * Left-column panel. Will host Trust Index highlights, suggested posts and
 * data-source info. Phase 1: placeholder surface only.
 */
@Component({
  selector: 'app-trust-index-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card],
  templateUrl: './trust-index-panel.html',
  styleUrl: './trust-index-panel.scss',
})
export class TrustIndexPanel {}

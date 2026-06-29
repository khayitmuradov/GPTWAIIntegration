import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Activate+ page header: title now, room reserved for a future subtitle. */
@Component({
  selector: 'app-activate-plus-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './activate-plus-header.html',
  styleUrl: './activate-plus-header.scss',
})
export class ActivatePlusHeader {}

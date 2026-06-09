import { Pipe, PipeTransform } from '@angular/core';
import { modelLabel, providerLabel } from '../../core/api/api.config';

/** Renders a stored provider value as its display label. */
@Pipe({ name: 'providerLabel' })
export class ProviderLabelPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return providerLabel(value);
  }
}

/** Renders a stored model id as a friendly model label. */
@Pipe({ name: 'modelLabel' })
export class ModelLabelPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return modelLabel(value);
  }
}

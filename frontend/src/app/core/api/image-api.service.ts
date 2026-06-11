import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  EditImageResponse,
  GenerateImageRequest,
  GenerateImageResponse,
  ImageProvider,
} from '../models/image.models';
import { ENDPOINTS, PROVIDER_CONFIG, toProviderWire } from './api.config';

/** Thin, typed wrapper over the image endpoints. */
@Injectable({ providedIn: 'root' })
export class ImageApiService {
  private readonly http = inject(HttpClient);

  generate(input: {
    provider: ImageProvider;
    prompt: string;
    size?: string;
    quality?: string;
  }): Observable<GenerateImageResponse> {
    const body: GenerateImageRequest = {
      provider: toProviderWire(input.provider),
      prompt: input.prompt,
      size: input.size,
      quality: input.quality,
      model: PROVIDER_CONFIG[input.provider].model,
    };
    return this.http.post<GenerateImageResponse>(ENDPOINTS.imageGenerate, body);
  }

  /** Image-to-image editing with a single provider (multipart/form-data). */
  edit(input: {
    file: File;
    prompt: string;
    provider: ImageProvider;
    size?: string;
    quality?: string;
  }): Observable<EditImageResponse> {
    const form = this.buildEditForm(input);
    form.append('provider', String(toProviderWire(input.provider)));
    return this.http.post<EditImageResponse>(ENDPOINTS.imageEdit, form);
  }

  private buildEditForm(input: {
    file: File;
    prompt: string;
    size?: string;
    quality?: string;
  }): FormData {
    const form = new FormData();
    form.append('image', input.file, input.file.name);
    form.append('prompt', input.prompt);
    if (input.size) {
      form.append('size', input.size);
    }
    if (input.quality) {
      form.append('quality', input.quality);
    }
    return form;
  }
}

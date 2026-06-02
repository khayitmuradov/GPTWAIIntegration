import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CompareImagesRequest,
  CompareImagesResponse,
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

  compare(input: CompareImagesRequest): Observable<CompareImagesResponse> {
    return this.http.post<CompareImagesResponse>(ENDPOINTS.imageCompare, input);
  }
}

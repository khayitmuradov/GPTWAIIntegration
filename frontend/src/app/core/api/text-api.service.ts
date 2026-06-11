import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { GenerateTextResponse } from '../models/text.models';
import { ENDPOINTS } from './api.config';

@Injectable({ providedIn: 'root' })
export class TextApiService {
  private readonly http = inject(HttpClient);

  /**
   * Generate marketing copy from a prompt and/or an optional source image (multipart).
   * At least one of prompt/image must be provided (enforced by the caller + backend).
   */
  generate(prompt: string, image: File | null): Observable<GenerateTextResponse> {
    const form = new FormData();
    if (prompt) {
      form.append('prompt', prompt);
    }
    if (image) {
      form.append('image', image, image.name);
    }
    return this.http.post<GenerateTextResponse>(ENDPOINTS.textGenerate, form);
  }
}

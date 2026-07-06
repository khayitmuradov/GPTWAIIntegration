import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { GeneratePromptRequest, GeneratePromptResponse } from '../models/prompt.models';
import { ENDPOINTS } from './api.config';

@Injectable({ providedIn: 'root' })
export class PromptApiService {
  private readonly http = inject(HttpClient);

  /**
   * Generate a content-generation prompt from Activate+ results + questionnaire
   * answers. JSON POST; the prompt is composed server-side (no AI provider yet).
   */
  generate(request: GeneratePromptRequest): Observable<GeneratePromptResponse> {
    return this.http.post<GeneratePromptResponse>(ENDPOINTS.promptGenerate, request);
  }
}

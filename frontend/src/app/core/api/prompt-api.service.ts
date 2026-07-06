import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  GeneratePromptRequest,
  GeneratePromptResponse,
  GenerateQuestionsRequest,
  GenerateQuestionsResponse,
} from '../models/prompt.models';
import { ENDPOINTS } from './api.config';

@Injectable({ providedIn: 'root' })
export class PromptApiService {
  private readonly http = inject(HttpClient);

  /**
   * Generate the clarifying questionnaire (4 single-choice questions) from the
   * compact Activate+ context. JSON POST; questions are AI-generated server-side.
   */
  generateQuestions(request: GenerateQuestionsRequest): Observable<GenerateQuestionsResponse> {
    return this.http.post<GenerateQuestionsResponse>(ENDPOINTS.promptQuestions, request);
  }

  /**
   * Generate a content-generation prompt from Activate+ results + questionnaire
   * answers. JSON POST; the prompt is composed server-side.
   */
  generate(request: GeneratePromptRequest): Observable<GeneratePromptResponse> {
    return this.http.post<GeneratePromptResponse>(ENDPOINTS.promptGenerate, request);
  }
}

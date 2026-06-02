import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { GenerateTextRequest, GenerateTextResponse } from '../models/text.models';
import { ENDPOINTS } from './api.config';

@Injectable({ providedIn: 'root' })
export class TextApiService {
  private readonly http = inject(HttpClient);

  generate(brief: string): Observable<GenerateTextResponse> {
    const body: GenerateTextRequest = { brief };
    return this.http.post<GenerateTextResponse>(ENDPOINTS.textGenerate, body);
  }
}

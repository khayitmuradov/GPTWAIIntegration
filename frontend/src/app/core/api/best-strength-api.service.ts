import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BestStrengthRequest, BestStrengthResult } from '../models/best-strength.models';
import { ENDPOINTS } from './api.config';

@Injectable({ providedIn: 'root' })
export class BestStrengthApiService {
  private readonly http = inject(HttpClient);

  /**
   * Generate a short celebratory post preview for the company's strongest statement.
   * JSON POST; the copy is written server-side by OpenAI.
   */
  generate(request: BestStrengthRequest): Observable<BestStrengthResult> {
    return this.http.post<BestStrengthResult>(ENDPOINTS.bestStrength, request);
  }
}

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BrandGuidelines } from '../models/brand-guidelines.models';
import { ENDPOINTS } from './api.config';

@Injectable({ providedIn: 'root' })
export class BrandGuidelinesApiService {
  private readonly http = inject(HttpClient);

  /** Current stored guidelines metadata, or null when none is uploaded. */
  get(): Observable<BrandGuidelines | null> {
    return this.http.get<BrandGuidelines | null>(ENDPOINTS.brandGuidelines);
  }

  /** Upload (or replace) the single brand-guidelines PDF (multipart). */
  upload(file: File): Observable<BrandGuidelines> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<BrandGuidelines>(ENDPOINTS.brandGuidelinesUpload, form);
  }

  /** Remove the stored PDF. */
  remove(): Observable<void> {
    return this.http.delete<void>(ENDPOINTS.brandGuidelines);
  }
}

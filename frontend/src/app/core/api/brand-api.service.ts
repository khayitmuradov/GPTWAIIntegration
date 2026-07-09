import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BrandProfile } from '../models/brand-profile.models';
import { ENDPOINTS } from './api.config';

@Injectable({ providedIn: 'root' })
export class BrandApiService {
  private readonly http = inject(HttpClient);

  /**
   * Extract a Brand Profile from an uploaded guidelines PDF. Multipart POST; the
   * field name `file` must match the backend's IFormFile parameter. A 422 means the
   * PDF couldn't be read into a usable profile (caller falls back to manual entry).
   */
  extract(file: File): Observable<BrandProfile> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<BrandProfile>(ENDPOINTS.brandExtract, form);
  }
}

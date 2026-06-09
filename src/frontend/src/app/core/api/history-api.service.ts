import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { GenerationRecord, TextRecord, VideoRecord } from '../models/history.models';
import { ENDPOINTS } from './api.config';

@Injectable({ providedIn: 'root' })
export class HistoryApiService {
  private readonly http = inject(HttpClient);

  getHistory(): Observable<GenerationRecord[]> {
    return this.http.get<GenerationRecord[]>(ENDPOINTS.imageHistory);
  }

  getTextHistory(): Observable<TextRecord[]> {
    return this.http.get<TextRecord[]>(ENDPOINTS.textHistory);
  }

  getVideoHistory(): Observable<VideoRecord[]> {
    return this.http.get<VideoRecord[]>(ENDPOINTS.videoHistory);
  }
}

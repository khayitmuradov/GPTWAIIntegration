import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { GenerateVideoRequest, GenerateVideoResponse } from '../models/video.models';
import { ENDPOINTS } from './api.config';

@Injectable({ providedIn: 'root' })
export class VideoApiService {
  private readonly http = inject(HttpClient);

  generate(request: GenerateVideoRequest): Observable<GenerateVideoResponse> {
    return this.http.post<GenerateVideoResponse>(ENDPOINTS.videoGenerate, request);
  }
}

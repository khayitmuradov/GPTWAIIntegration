import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CompareVideoEditResponse,
  CompareVideoRequest,
  CompareVideosResponse,
  EditVideoResponse,
  GenerateVideoRequest,
  VideoProvider,
  VideoResult,
} from '../models/video.models';
import { ENDPOINTS } from './api.config';

/** Thin, typed wrapper over the video endpoints (mirrors ImageApiService). */
@Injectable({ providedIn: 'root' })
export class VideoApiService {
  private readonly http = inject(HttpClient);

  generate(input: {
    provider: VideoProvider;
    prompt: string;
    model: string;
    size: string;
    quality: string;
    durationSeconds: number;
  }): Observable<VideoResult> {
    const body: GenerateVideoRequest = {
      provider: input.provider,
      prompt: input.prompt,
      model: input.model,
      size: input.size,
      quality: input.quality,
      durationSeconds: input.durationSeconds,
    };
    return this.http.post<VideoResult>(ENDPOINTS.videoGenerate, body);
  }

  compare(input: CompareVideoRequest): Observable<CompareVideosResponse> {
    return this.http.post<CompareVideosResponse>(ENDPOINTS.videoCompare, input);
  }

  /** Video-to-video editing with a single provider (multipart/form-data). */
  edit(input: {
    file: File;
    prompt: string;
    provider: VideoProvider;
    model: string;
    size?: string | null;
    quality: string;
    durationSeconds: number;
    preserveOriginalRatio: boolean;
  }): Observable<EditVideoResponse> {
    const form = this.buildEditForm(input);
    form.append('provider', input.provider);
    form.append('model', input.model);
    return this.http.post<EditVideoResponse>(ENDPOINTS.videoEdit, form);
  }

  /** Video editing across both providers for side-by-side comparison. */
  editCompare(input: {
    file: File;
    prompt: string;
    size?: string | null;
    quality: string;
    durationSeconds: number;
    preserveOriginalRatio: boolean;
  }): Observable<CompareVideoEditResponse> {
    const form = this.buildEditForm(input);
    return this.http.post<CompareVideoEditResponse>(ENDPOINTS.videoEditCompare, form);
  }

  private buildEditForm(input: {
    file: File;
    prompt: string;
    size?: string | null;
    quality: string;
    durationSeconds: number;
    preserveOriginalRatio: boolean;
  }): FormData {
    const form = new FormData();
    form.append('sourceVideo', input.file, input.file.name);
    form.append('prompt', input.prompt);
    form.append('quality', input.quality);
    form.append('durationSeconds', String(input.durationSeconds));
    form.append('preserveOriginalRatio', String(input.preserveOriginalRatio));
    // Omit size when preserving the source ratio (backend derives it from the source).
    if (!input.preserveOriginalRatio && input.size) {
      form.append('size', input.size);
    }
    return form;
  }
}

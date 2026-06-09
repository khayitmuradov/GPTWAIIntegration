import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ContentStatus, SocialPostItem } from '../models/social-post.models';
import { ENDPOINTS, STATUS_ENDPOINTS } from './api.config';

@Injectable({ providedIn: 'root' })
export class SocialPostsApiService {
  private readonly http = inject(HttpClient);

  /** Unified feed of generated images + texts. */
  getAll(): Observable<SocialPostItem[]> {
    return this.http.get<SocialPostItem[]>(ENDPOINTS.socialPosts);
  }

  /** A single unified item by id (image or text) — for the details page. */
  getById(id: string): Observable<SocialPostItem> {
    return this.http.get<SocialPostItem>(`${ENDPOINTS.socialPosts}/${id}`);
  }

  /** Routes the status update to the correct endpoint based on item type. */
  updateStatus(item: SocialPostItem, status: ContentStatus): Observable<unknown> {
    const url =
      item.type === 'text'
        ? STATUS_ENDPOINTS.text(item.id)
        : item.type === 'video'
          ? STATUS_ENDPOINTS.video(item.id)
          : STATUS_ENDPOINTS.image(item.id);
    return this.http.patch(url, { status });
  }
}

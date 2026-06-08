/** POST /api/videos/generate request body. */
export interface GenerateVideoRequest {
  prompt: string;
  model: string;
  aspectRatio: string;
  quality: string;
  durationSeconds: number;
}

/** Result of a completed video generation job. */
export interface GenerateVideoResponse {
  id: string;
  prompt: string;
  model: string;
  fileName: string;
  publicUrl: string;
  durationSeconds: number;
  status: string;
  createdAt: string;
  aspectRatio?: string | null;
}

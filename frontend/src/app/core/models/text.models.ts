/** Text generation domain models — mirror `backend/Models/GenerateText*`. */

export interface GenerateTextRequest {
  brief: string;
}

export interface GenerateTextResponse {
  generatedText: string;
  /** Public URL of the optional source image used as vision context (null for text-only). */
  imageUrl?: string | null;
}

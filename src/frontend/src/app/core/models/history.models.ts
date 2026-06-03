/**
 * Generation history model — mirrors `backend/Models/GenerationRecord`,
 * returned by GET /api/images/history.
 */
export interface GenerationRecord {
  id: string;
  prompt: string;
  provider: string;
  model: string;
  generationTimeMs: number;
  estimatedCost: number;
  imageUrl: string;
  createdAt: string;
  /** 'generate' (text-to-image) or 'edit' (image-to-image). */
  type?: string;
  /** Source image URL for edit records. */
  originalImageUrl?: string | null;
}

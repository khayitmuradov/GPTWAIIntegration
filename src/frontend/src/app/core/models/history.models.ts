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
  /** Workflow status (Draft / PendingApproval / Approved / Published). */
  status?: string;
  /** 'generate' (text-to-image) or 'edit' (image-to-image). */
  type?: string;
  /** Source image URL for edit records. */
  originalImageUrl?: string | null;
}

/** A persisted text generation, from GET /api/texts/history. */
export interface TextRecord {
  id: string;
  prompt: string;
  generatedText: string;
  provider: string;
  model: string;
  generationTimeMs: number;
  estimatedCost: number;
  status?: string;
  createdAt: string;
  updatedAt?: string;
}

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
  /** Requested size value (e.g. "1536x1024"), used to restore the workspace. */
  size?: string | null;
  /** Requested quality (low/medium/high). */
  quality?: string | null;
}

/** A persisted text generation, from GET /api/texts/history. */
export interface TextRecord {
  id: string;
  prompt: string;
  generatedText: string;
  provider: string;
  model: string;
  /** Optional source image (vision context) the copy was generated from. */
  imageUrl?: string | null;
  generationTimeMs: number;
  estimatedCost: number;
  status?: string;
  createdAt: string;
  updatedAt?: string;
}

/** A persisted video generation, from GET /api/videos/history. */
export interface VideoRecord {
  id: string;
  provider: string;
  prompt: string;
  model: string;
  fileName: string;
  publicUrl: string;
  durationSeconds: number;
  size?: string | null;
  quality?: string | null;
  aspectRatio?: string | null;
  isEdit: boolean;
  isComparisonResult: boolean;
  generationTimeMs: number;
  estimatedCost: number;
  status?: string;
  createdAt: string;
  updatedAt?: string;
}

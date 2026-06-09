/** Unified Kanban item from GET /api/social-posts (image, text or video). */
export interface SocialPostItem {
  id: string;
  type: 'image' | 'text' | 'video';
  status: string;
  prompt: string;
  provider: string;
  model: string;
  imageUrl?: string | null;
  originalImageUrl?: string | null;
  generatedText?: string | null;
  generationTimeMs: number;
  estimatedCost: number;
  isComparisonResult: boolean;
  size?: string | null;
  quality?: string | null;
  createdAt: string;
  updatedAt?: string;
  // Video-specific
  videoUrl?: string | null;
  durationSeconds?: number | null;
  aspectRatio?: string | null;
  isEdit?: boolean;
}

/** Backend ContentStatus values (the source of truth). */
export type ContentStatus = 'Draft' | 'PendingApproval' | 'Approved' | 'Published';

export interface KanbanColumnDef {
  key: string;
  label: string;
  status: ContentStatus;
}

/** The four Kanban columns; "Pending" maps to the PendingApproval status. */
export const KANBAN_COLUMNS: KanbanColumnDef[] = [
  { key: 'draft', label: 'Draft', status: 'Draft' },
  { key: 'pending', label: 'Pending Approval', status: 'PendingApproval' },
  { key: 'approved', label: 'Approved', status: 'Approved' },
  { key: 'published', label: 'Published', status: 'Published' },
];

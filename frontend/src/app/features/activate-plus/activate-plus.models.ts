/**
 * Activate+ domain + view models.
 *
 * These describe the shape of Activate+ data independently of where it comes
 * from. In the prototype they are populated from local placeholder data
 * (activate-plus.data.ts); later phases can populate the same shapes from Excel
 * Trust Index imports, benchmark imports, AI generation, or the database without
 * changing the components that consume them.
 */
import { StatementScore } from './calculation/statement-score-builder';

/** Company / brand context shared across every generated preview. */
export interface CompanyProfile {
  name: string;
  /** Certification label, e.g. "Certified · 2026". */
  certification: string;
  /** Text for the recognition badge placeholder. */
  badgeLabel: string;
}

/** One Trust Index highlight (a single statement/dimension score vs benchmark). */
export interface TrustInsight {
  id: string;
  title: string;
  /** Company score, 0–100. */
  companyScore: number;
  /** Sector/benchmark score, 0–100. */
  benchmarkScore: number;
  /** Supporting comparison line, e.g. "+12pp above sector average". */
  comparisonText: string;
  /** Accent colour used by the score bar + suggestion indicator. */
  color: string;
  /**
   * Highest client-scoring statement within this dimension (the "top
   * achievement"). Reuses StatementScore; undefined for placeholder insights.
   */
  topStatement?: StatementScore;
}

/** The generated content shown in the preview (the AI-authored parts of a post). */
export interface GeneratedPreview {
  /** Pre-formatted headline score, e.g. "84%". */
  score: string;
  /** Main statement shown on the social image. */
  headline: string;
  /** Generated post body copy. */
  body: string;
  hashtags: string[];
}

/** One recommended story, derived from a Trust Insight or a single statement. */
export interface SuggestedPost {
  id: string;
  /** Label shown in the suggestion list. */
  title: string;
  /** Grouping label, e.g. "Culture", "Leadership". */
  category: string;
  /** The Trust Insight this story is built from (drives the indicator colour). */
  insightId: string;
  /**
   * The parent Focus-Area/dimension id (the owning TrustInsight.id), or null when
   * the post can't be resolved to a dimension. Used by prompt generation to read
   * the correct dimension's score/comparison instead of falling back to another
   * dimension's numbers. Presentation (accent colour) still keys off insightId.
   */
  dimensionId: string | null;
  /** The generated content to preview when this suggestion is selected. */
  preview: GeneratedPreview;
  /**
   * The source statement score, when this post is statement-driven (Phase 10.5).
   * Reuses StatementScore (stmtNum / text / clientPct / benchmarkPct / delta)
   * rather than duplicating its fields. Undefined for placeholder posts.
   */
  statement?: StatementScore;
}

/** The single view model the Activate+ page binds to. */
export interface ActivatePlusViewModel {
  company: CompanyProfile;
  insights: TrustInsight[];
  suggestions: SuggestedPost[];
  /** The suggestion currently being previewed. */
  selectedSuggestion: SuggestedPost;
}

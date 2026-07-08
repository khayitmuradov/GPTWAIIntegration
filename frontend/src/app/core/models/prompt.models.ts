/**
 * DTOs for the Prompt Generation endpoint (`POST /api/prompt/generate`).
 *
 * These mirror the backend records (GPTW.Plus.Api.Models.PromptGeneration*).
 * Property names are camelCase to match ASP.NET Core's web JSON defaults.
 */

/** The suggestion the user is building content around. */
export interface PromptSuggestion {
  title: string;
  category: string | null;
}

/** The specific statement behind the selected suggestion (all integers). */
export interface PromptSelectedStatement {
  /** English statement text. */
  text: string;
  /** Client % favourable (integer). */
  clientPct: number;
  /** Absolute benchmark % favourable (integer). */
  benchmarkPct: number;
  /** clientPct − benchmarkPct (integer). */
  deltaPp: number;
}

/** Calculated Activate+ context that frames the prompt (no recalculation server-side). */
export interface ActivatePlusPromptContext {
  company: string;
  /** Benchmark cohort name, e.g. "UK Best Workplaces" (fallback "sector benchmark"). */
  benchmarkName: string;
  /** The selected suggestion's statement, or null for dimension-level suggestions. */
  selectedStatement: PromptSelectedStatement | null;
  /** Selected dimension's overall score, passed through from the TrustInsight (null if unresolved). */
  dimensionScore: number | null;
  /** Selected dimension's name (null if unresolved). */
  dimensionName: string | null;
  /** Selected dimension's comparison line, passed through from the TrustInsight (null if unresolved). */
  comparisonText: string | null;
  suggestion: PromptSuggestion | null;
}

/** One answered clarifying question (labels included so the server needn't map ids). */
export interface PromptQuestionAnswer {
  questionId: string;
  question: string;
  optionId: string;
  optionLabel: string;
}

/** Request body for prompt generation. */
export interface GeneratePromptRequest {
  context: ActivatePlusPromptContext;
  answers: PromptQuestionAnswer[];
}

/** Response body: the generated prompt. */
export interface GeneratePromptResponse {
  prompt: string;
}

/** Request body for clarifying-question generation (same context, no answers yet). */
export interface GenerateQuestionsRequest {
  context: ActivatePlusPromptContext;
}

/** One answer option in a generated question (wire DTO; matches PromptQuestionOption). */
export interface GeneratedQuestionOption {
  id: string;
  label: string;
}

/** One generated clarifying question (wire DTO; matches PromptQuestion). */
export interface GeneratedQuestion {
  id: string;
  question: string;
  options: GeneratedQuestionOption[];
}

/** Response body: the AI-generated clarifying questionnaire (exactly 4 questions). */
export interface GenerateQuestionsResponse {
  questions: GeneratedQuestion[];
}

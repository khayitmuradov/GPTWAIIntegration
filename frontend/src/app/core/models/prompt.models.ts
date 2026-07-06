/**
 * DTOs for the Prompt Generation endpoint (`POST /api/prompt/generate`).
 *
 * These mirror the backend records (GPTW.Plus.Api.Models.PromptGeneration*).
 * Property names are camelCase to match ASP.NET Core's web JSON defaults.
 */

/** One statement + its favourable score, sent as supporting evidence. */
export interface PromptStatementEvidence {
  text: string;
  score: number;
}

/** The suggestion the user is building content around. */
export interface PromptSuggestion {
  title: string;
  category: string | null;
  headline: string | null;
  score: string | null;
}

/** Calculated Activate+ context that frames the prompt (no recalculation server-side). */
export interface ActivatePlusPromptContext {
  company: string;
  benchmarkLabel: string | null;
  respondentCount: number | null;
  /** Selected dimension's overall score + comparison line, passed through from the TrustInsight. */
  dimensionScore: number | null;
  comparisonText: string | null;
  suggestion: PromptSuggestion | null;
  strengths: PromptStatementEvidence[];
  opportunities: PromptStatementEvidence[];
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

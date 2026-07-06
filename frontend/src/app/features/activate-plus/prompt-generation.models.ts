/**
 * AI Prompt Generation — domain models (skeleton).
 *
 * Types for the future feature that turns calculated Trust Index results into a
 * generation-ready prompt via a multi-step, single-choice clarifying-questions
 * flow. Nothing here calls an AI provider or the backend yet — these shapes exist
 * so the store can hold the flow's state and future phases can populate them
 * without changing consumers.
 */

/** One selectable answer for a clarifying question. */
export interface PromptQuestionOption {
  id: string;
  label: string;
}

/** A single-choice clarifying question shown during prompt generation. */
export interface PromptQuestion {
  id: string;
  /** The question text presented to the user. */
  question: string;
  /** The available single-choice answers. */
  options: PromptQuestionOption[];
}

/**
 * The user's answers to the clarifying questions, keyed by question id → the
 * chosen option id. Empty until the user answers.
 */
export type PromptAnswers = Record<string, string>;

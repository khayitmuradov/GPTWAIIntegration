import { PromptQuestion } from './prompt-generation.models';

/**
 * Hardcoded sample clarifying questions for the Prompt Generation flow.
 *
 * Placeholder content for this phase — a later phase will derive questions from
 * the imported results / AI. The shapes are real `PromptQuestion`s so nothing
 * downstream changes when the source is swapped.
 */
export const SAMPLE_PROMPT_QUESTIONS: PromptQuestion[] = [
  {
    id: 'content-type',
    question: 'What type of content do you want?',
    options: [
      { id: 'linkedin', label: 'LinkedIn' },
      { id: 'facebook', label: 'Facebook' },
      { id: 'blog', label: 'Blog' },
      { id: 'internal', label: 'Internal communication' },
    ],
  },
  {
    id: 'tone',
    question: 'What tone should be used?',
    options: [
      { id: 'professional', label: 'Professional' },
      { id: 'friendly', label: 'Friendly' },
      { id: 'inspirational', label: 'Inspirational' },
      { id: 'formal', label: 'Formal' },
    ],
  },
  {
    id: 'audience',
    question: 'Who is the target audience?',
    options: [
      { id: 'employees', label: 'Employees' },
      { id: 'managers', label: 'Managers' },
      { id: 'candidates', label: 'Candidates' },
      { id: 'customers', label: 'Customers' },
    ],
  },
  {
    id: 'goal',
    question: 'What is the primary goal?',
    options: [
      { id: 'celebrate', label: 'Celebrate strengths' },
      { id: 'employer-brand', label: 'Improve employer brand' },
      { id: 'engagement', label: 'Increase engagement' },
      { id: 'recruitment', label: 'Recruitment' },
    ],
  },
];

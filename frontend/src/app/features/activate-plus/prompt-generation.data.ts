import { PromptQuestion } from './prompt-generation.models';

/**
 * The Activate+ clarifying questions. Static and curated — the four ids
 * (content-type / tone / audience / goal) are the contract the backend reads by
 * `questionId`, so keep them stable. Shown one at a time by the prompt flow; the
 * chosen labels steer the generated copy's channel, tone, audience and goal.
 */
export const PROMPT_QUESTIONS: PromptQuestion[] = [
  {
    id: 'content-type',
    question: 'Where will this post be published?',
    options: [
      { id: 'linkedin', label: 'LinkedIn' },
      { id: 'facebook', label: 'Facebook' },
      { id: 'instagram', label: 'Instagram' },
      { id: 'careers-site', label: 'Careers site' },
    ],
  },
  {
    id: 'tone',
    question: 'What tone should the copy use?',
    options: [
      { id: 'professional', label: 'Professional' },
      { id: 'warm', label: 'Warm & human' },
      { id: 'inspirational', label: 'Inspirational' },
      { id: 'confident', label: 'Bold & confident' },
    ],
  },
  {
    id: 'audience',
    question: 'Who is the primary audience?',
    options: [
      { id: 'candidates', label: 'Prospective candidates' },
      { id: 'employees', label: 'Current employees' },
      { id: 'leaders', label: 'Industry & peers' },
      { id: 'customers', label: 'Customers & partners' },
    ],
  },
  {
    id: 'goal',
    question: "What's the main goal of this post?",
    options: [
      { id: 'employer-brand', label: 'Strengthen employer brand' },
      { id: 'attract-talent', label: 'Attract talent' },
      { id: 'celebrate', label: 'Celebrate the team' },
      { id: 'engagement', label: 'Drive engagement' },
    ],
  },
];

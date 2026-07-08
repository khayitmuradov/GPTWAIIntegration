/**
 * Local placeholder data for the Activate+ prototype, plus the view-model
 * assembler. Frontend-only — NOT fetched, parsed, or persisted. This is the
 * single place prototype data lives; later phases replace these constants with
 * data from Excel imports / AI generation while keeping the same model shapes.
 */
import {
  ActivatePlusViewModel,
  CompanyProfile,
  SuggestedPost,
  TrustInsight,
} from './activate-plus.models';

/** Company/brand context — defined once and reused across previews. */
export const ACTIVATE_PLUS_COMPANY: CompanyProfile = {
  name: 'Acme Corp',
  certification: 'Certified · 2026',
  badgeLabel: 'Great Place To Work',
};

export const ACTIVATE_PLUS_INSIGHTS: TrustInsight[] = [
  {
    id: 'psych-safety',
    title: 'Psychological Safety',
    companyScore: 84,
    benchmarkScore: 72,
    comparisonText: '+12pp above sector average',
    color: '#17926a',
  },
  {
    id: 'leadership-trust',
    title: 'Leadership Trust',
    companyScore: 78,
    benchmarkScore: 69,
    comparisonText: '+9pp above sector average',
    color: '#ff1628',
  },
  {
    id: 'pride',
    title: 'Pride in the Organisation',
    companyScore: 91,
    benchmarkScore: 80,
    comparisonText: '+11pp above sector average',
    color: '#f5a524',
  },
];

export const ACTIVATE_PLUS_SUGGESTIONS: SuggestedPost[] = [
  {
    id: 'psych-safety',
    title: 'Celebrate your Psychological Safety score',
    category: 'Culture',
    insightId: 'psych-safety',
    dimensionId: 'psych-safety',
    preview: {
      score: '84%',
      headline: '84% of our people say Acme Corp is a psychologically safe place to work.',
      body:
        "We're proud that 84% of our team feel safe to speak up, share ideas and be themselves " +
        'at work. Psychological safety is the foundation of everything we build together.',
      hashtags: ['#GreatPlaceToWork', '#PsychologicalSafety', '#CompanyCulture'],
    },
  },
  {
    id: 'leadership-trust',
    title: 'Highlight your leadership trust gains',
    category: 'Leadership',
    insightId: 'leadership-trust',
    dimensionId: 'leadership-trust',
    preview: {
      score: '78%',
      headline: '78% of our people trust the people they work for at Acme Corp.',
      body:
        'Trust starts at the top. 78% of our team trust our leadership — 9 points above our ' +
        'sector average. Thank you to every leader who shows up with honesty and care.',
      hashtags: ['#GreatPlaceToWork', '#Leadership', '#EmployerBranding'],
    },
  },
  {
    id: 'pride',
    title: 'Share your pride milestone',
    category: 'Recognition',
    insightId: 'pride',
    dimensionId: 'pride',
    preview: {
      score: '91%',
      headline: '91% of our people are proud to tell others they work at Acme Corp.',
      body:
        '91% of our team are proud to say they work here. That pride is earned every day by the ' +
        "people who make Acme Corp what it is — and we couldn't be prouder of them right back.",
      hashtags: ['#GreatPlaceToWork', '#ProudToWorkHere', '#WorkplaceCulture'],
    },
  },
];

/**
 * Assemble the page view model for a given selected suggestion. Pure function —
 * no side effects.
 *
 * `insights`, `suggestions` and `company` all default to the placeholder
 * constants, so existing callers are unchanged. When the page has imported
 * workbooks it passes the calculated TrustInsight[], the SuggestedPost[]
 * generated from them, and the company profile read from the workbook; those are
 * the only slices that swap. The selected suggestion is resolved from whichever
 * `suggestions` list is in use (one assembly path, no duplication).
 */
export function createActivatePlusViewModel(
  selectedSuggestionId: string = ACTIVATE_PLUS_SUGGESTIONS[0].id,
  insights: TrustInsight[] = ACTIVATE_PLUS_INSIGHTS,
  suggestions: SuggestedPost[] = ACTIVATE_PLUS_SUGGESTIONS,
  company: CompanyProfile = ACTIVATE_PLUS_COMPANY,
): ActivatePlusViewModel {
  const selectedSuggestion =
    suggestions.find((s) => s.id === selectedSuggestionId) ?? suggestions[0];

  return {
    company,
    insights,
    suggestions,
    selectedSuggestion,
  };
}

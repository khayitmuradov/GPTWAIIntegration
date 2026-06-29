/**
 * Local placeholder data for the Activate+ prototype UI.
 *
 * Frontend-only — this is NOT fetched, parsed, or persisted. It exists purely to
 * demonstrate selection + preview behaviour in the prototype. Replace with real
 * Trust Index data in a later phase.
 */

export interface TrustInsight {
  id: string;
  title: string;
  /** Company score, 0–100. */
  companyScore: number;
  /** Sector/benchmark score, 0–100. */
  benchmarkScore: number;
  /** Supporting comparison line. */
  comparison: string;
  /** Accent colour for the score bar. */
  color: string;
}

export interface SuggestedPost {
  id: string;
  /** Label shown in the suggestion list. */
  title: string;
  /** Indicator colour in the suggestion list. */
  color: string;

  // ----- Social preview card -----
  companyName: string;
  certification: string;
  /** Pre-formatted headline score, e.g. "84%". */
  score: string;
  statement: string;
  badgeLabel: string;

  // ----- Generated post -----
  postText: string;
  hashtags: string[];
}

export const TRUST_INSIGHTS: TrustInsight[] = [
  {
    id: 'psych-safety',
    title: 'Psychological Safety',
    companyScore: 84,
    benchmarkScore: 72,
    comparison: '+12pp above sector average',
    color: '#17926a',
  },
  {
    id: 'leadership-trust',
    title: 'Leadership Trust',
    companyScore: 78,
    benchmarkScore: 69,
    comparison: '+9pp above sector average',
    color: '#ff1628',
  },
  {
    id: 'pride',
    title: 'Pride in the Organisation',
    companyScore: 91,
    benchmarkScore: 80,
    comparison: '+11pp above sector average',
    color: '#f5a524',
  },
];

export const SUGGESTED_POSTS: SuggestedPost[] = [
  {
    id: 'psych-safety',
    title: 'Celebrate your Psychological Safety score',
    color: '#17926a',
    companyName: 'Acme Corp',
    certification: 'Certified · 2026',
    score: '84%',
    statement: '84% of our people say Acme Corp is a psychologically safe place to work.',
    badgeLabel: 'Great Place To Work',
    postText:
      "We're proud that 84% of our team feel safe to speak up, share ideas and be themselves at " +
      'work. Psychological safety is the foundation of everything we build together.',
    hashtags: ['#GreatPlaceToWork', '#PsychologicalSafety', '#CompanyCulture'],
  },
  {
    id: 'leadership-trust',
    title: 'Highlight your leadership trust gains',
    color: '#ff1628',
    companyName: 'Acme Corp',
    certification: 'Certified · 2026',
    score: '78%',
    statement: '78% of our people trust the people they work for at Acme Corp.',
    badgeLabel: 'Great Place To Work',
    postText:
      'Trust starts at the top. 78% of our team trust our leadership — 9 points above our sector ' +
      'average. Thank you to every leader who shows up with honesty and care.',
    hashtags: ['#GreatPlaceToWork', '#Leadership', '#EmployerBranding'],
  },
  {
    id: 'pride',
    title: 'Share your pride milestone',
    color: '#f5a524',
    companyName: 'Acme Corp',
    certification: 'Certified · 2026',
    score: '91%',
    statement: '91% of our people are proud to tell others they work at Acme Corp.',
    badgeLabel: 'Great Place To Work',
    postText:
      '91% of our team are proud to say they work here. That pride is earned every day by the ' +
      "people who make Acme Corp what it is — and we couldn't be prouder of them right back.",
    hashtags: ['#GreatPlaceToWork', '#ProudToWorkHere', '#WorkplaceCulture'],
  },
];

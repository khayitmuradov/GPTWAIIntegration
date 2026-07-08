import { describe, expect, it } from 'vitest';
import { buildPromptContext } from './prompt-context';
import { ActivatePlusViewModel, SuggestedPost, TrustInsight } from './activate-plus.models';
import { StatementScore } from './calculation/statement-score-builder';
import { BrandProfile } from '../../core/models/brand-profile.models';

/** Two dimensions; the SECOND owns the statement behind the selected suggestion. */
const INSIGHTS: TrustInsight[] = [
  {
    id: 'credibility',
    title: 'Credibility',
    companyScore: 70,
    benchmarkScore: 60,
    comparisonText: '+10pp above sector average',
    color: '#000',
  },
  {
    id: 'fairness',
    title: 'Fairness',
    companyScore: 59,
    benchmarkScore: 43,
    comparisonText: '+16pp above sector average',
    color: '#111',
  },
];

const STATEMENT: StatementScore = {
  stmtNum: 12,
  text: 'receive a fair share of the profits',
  clientPct: 59,
  benchmarkPct: 43,
  delta: 16,
  respondentCount: 100,
};

function vmWith(suggestion: SuggestedPost): ActivatePlusViewModel {
  return {
    company: { name: 'Acme Corp', certification: 'Certified', badgeLabel: 'Great Place To Work' },
    insights: INSIGHTS,
    suggestions: [suggestion],
    selectedSuggestion: suggestion,
  };
}

describe('buildPromptContext', () => {
  it('resolves the correct dimension for a stmt-<n> suggestion via dimensionId', () => {
    const suggestion: SuggestedPost = {
      id: 'stmt-12',
      title: 'Highlight fairness at work',
      category: 'Fairness',
      insightId: 'stmt-12', // does NOT match any insight id
      dimensionId: 'fairness', // the fix: resolves the owning Focus Area
      preview: { score: '59%', headline: 'h', body: 'b', hashtags: [] },
      statement: STATEMENT,
    };

    const ctx = buildPromptContext(vmWith(suggestion), 'UK Best Workplaces');

    // Resolves the fairness dimension — NOT the first insight (credibility, 70).
    expect(ctx.dimensionScore).toBe(59);
    expect(ctx.dimensionName).toBe('Fairness');
    expect(ctx.comparisonText).toBe('+16pp above sector average');
    expect(ctx.selectedStatement).toEqual({
      text: 'receive a fair share of the profits',
      clientPct: 59,
      benchmarkPct: 43,
      deltaPp: 16,
    });
    expect(ctx.benchmarkName).toBe('UK Best Workplaces');
  });

  it('sends null dimension fields when dimensionId does not resolve (no fallback)', () => {
    const suggestion: SuggestedPost = {
      id: 'stmt-99',
      title: 'Orphan statement',
      category: 'Wellbeing',
      insightId: 'stmt-99',
      dimensionId: 'does-not-exist',
      preview: { score: '50%', headline: 'h', body: 'b', hashtags: [] },
      statement: STATEMENT,
    };

    const ctx = buildPromptContext(vmWith(suggestion), 'sector benchmark');

    expect(ctx.dimensionScore).toBeNull();
    expect(ctx.dimensionName).toBeNull();
    expect(ctx.comparisonText).toBeNull();
    // The statement itself is still shipped.
    expect(ctx.selectedStatement?.clientPct).toBe(59);
  });

  it('includes the brand profile when provided, null when omitted', () => {
    const suggestion: SuggestedPost = {
      id: 'stmt-12',
      title: 'Highlight fairness at work',
      category: 'Fairness',
      insightId: 'stmt-12',
      dimensionId: 'fairness',
      preview: { score: '59%', headline: 'h', body: 'b', hashtags: [] },
      statement: STATEMENT,
    };
    const brand: BrandProfile = {
      brandName: 'Acme',
      colors: { primary: '#0055AA', secondary: null, accents: [] },
      typography: { primaryFont: null, styleDescription: 'clean sans' },
      toneOfVoice: ['warm'],
      imageryStyle: 'candid',
      avoid: [],
    };

    expect(buildPromptContext(vmWith(suggestion), 'UK Best Workplaces', brand).brandProfile).toBe(brand);
    expect(buildPromptContext(vmWith(suggestion), 'UK Best Workplaces').brandProfile).toBeNull();
  });
});

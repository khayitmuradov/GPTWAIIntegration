/**
 * Suggested-post builder. Pure TypeScript — no Angular, no services, no I/O, no
 * randomness, no AI. Maps each calculated Trust Insight to exactly one
 * SuggestedPost (the existing domain model) with a deterministic title and a
 * templated, non-AI preview derived from the insight's numbers.
 *
 *   TrustInsight[] → SuggestedPost[]
 *
 * The real marketing copy is still produced later by Create Post; this preview
 * is a deterministic placeholder so the page renders consistently after import.
 */
import { GeneratedPreview, SuggestedPost, TrustInsight } from '../activate-plus.models';

interface TitleRule {
  readonly match: RegExp;
  readonly title: (insightTitle: string) => string;
}

/** Deterministic title mapping by insight keyword — first match wins. */
const TITLE_RULES: readonly TitleRule[] = [
  { match: /psychological safety/i, title: () => 'Celebrate your Psychological Safety results' },
  { match: /leadership/i, title: () => 'Highlight Leadership Trust' },
  { match: /pride/i, title: () => 'Share your Pride story' },
  { match: /engagement/i, title: (t) => `Celebrate your ${t}` },
  { match: /respect/i, title: () => 'Showcase your Respect culture' },
  { match: /innovation/i, title: () => 'Tell your Innovation story' },
  { match: /fairness/i, title: () => 'Highlight Fairness' },
  { match: /values/i, title: () => 'Share your Values' },
  { match: /camaraderie/i, title: () => 'Share your Camaraderie story' },
  { match: /credibility/i, title: () => 'Highlight your Credibility' },
  { match: /well-?being/i, title: () => 'Celebrate your Wellbeing' },
  { match: /communication/i, title: () => 'Showcase your Communication' },
  { match: /\b(dei|diversity|inclusion|equity)\b/i, title: () => 'Share your DEI commitment' },
];

/**
 * Build one SuggestedPost per Trust Insight. The suggestion's `id` and
 * `insightId` are the insight's id, so the suggestion links back to its insight
 * (indicator colour + Create Content brief resolve to the right insight).
 */
export function buildSuggestedPosts(insights: TrustInsight[]): SuggestedPost[] {
  return insights.map((insight) => ({
    id: insight.id,
    title: titleFor(insight.title),
    category: insight.title,
    insightId: insight.id,
    preview: buildPreview(insight),
  }));
}

/** Deterministic title from the insight title, with a sensible generic fallback. */
function titleFor(insightTitle: string): string {
  const rule = TITLE_RULES.find((r) => r.match.test(insightTitle));
  return rule ? rule.title(insightTitle) : `Celebrate your ${insightTitle}`;
}

/** Templated, non-AI preview built from the insight's own numbers. */
function buildPreview(insight: TrustInsight): GeneratedPreview {
  const score = `${insight.companyScore}%`;
  return {
    score,
    headline: `${score} favourable on ${insight.title}.`,
    body:
      `Our people rated ${insight.title} at ${score} favourable — ${insight.comparisonText}. ` +
      `A result worth celebrating and sharing with our community.`,
    hashtags: ['#GreatPlaceToWork', `#${toHashtag(insight.title)}`, '#EmployerBranding'],
  };
}

/** PascalCase, alphanumeric-only hashtag token (e.g. "Psychological Safety" → "PsychologicalSafety"). */
function toHashtag(title: string): string {
  const token = title
    .replace(/[^a-zA-Z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
  return token || 'Workplace';
}

/**
 * Suggested-post builder. Pure TypeScript — no Angular, no services, no I/O, no
 * randomness, no AI. Maps each calculated Trust Insight to exactly one
 * SuggestedPost (the existing domain model) with a deterministic title.
 *
 *   TrustInsight[] (+ imported workbooks) → SuggestedPost[]
 *
 * When the imported workbooks are supplied, the preview is generated from the
 * strongest supporting evidence (reusing the brief context); otherwise it falls
 * back to a simple templated preview. The real marketing copy is still produced
 * later by Create Post.
 */
import { GeneratedPreview, SuggestedPost, TrustInsight } from '../activate-plus.models';
import { ParsedBenchmarkWorkbook, ParsedTrustIndexWorkbook } from '../import/workbook.models';
import { BriefContext, buildBriefContext } from '../activate-plus.brief-context';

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
 * `insightId` are the insight's id, so the suggestion links back to its insight.
 * When the workbooks are supplied, the preview uses the strongest evidence.
 */
export function buildSuggestedPosts(
  insights: TrustInsight[],
  trustIndex?: ParsedTrustIndexWorkbook | null,
  benchmark?: ParsedBenchmarkWorkbook | null,
): SuggestedPost[] {
  return insights.map((insight) => ({
    id: insight.id,
    title: titleFor(insight.title),
    category: insight.title,
    insightId: insight.id,
    dimensionId: insight.id, // dimension-driven posts are their own Focus Area
    preview: buildPreview(insight, trustIndex, benchmark),
  }));
}

/** Deterministic title from the insight title, with a sensible generic fallback. */
function titleFor(insightTitle: string): string {
  const rule = TITLE_RULES.find((r) => r.match.test(insightTitle));
  return rule ? rule.title(insightTitle) : `Celebrate your ${insightTitle}`;
}

/** Evidence-based preview when workbooks are available, else a basic template. */
function buildPreview(
  insight: TrustInsight,
  trustIndex?: ParsedTrustIndexWorkbook | null,
  benchmark?: ParsedBenchmarkWorkbook | null,
): GeneratedPreview {
  const context = trustIndex && benchmark ? buildBriefContext(insight, trustIndex, benchmark) : null;
  return context && context.strengths.length > 0
    ? buildEvidencePreview(insight, context)
    : buildBasicPreview(insight);
}

/** Deterministic preview led by the single strongest statement. */
function buildEvidencePreview(insight: TrustInsight, context: BriefContext): GeneratedPreview {
  const top = context.strengths[0];
  const highlights = context.strengths.slice(0, 2).map((e) => `“${stripPeriod(e.text)}”`);
  return {
    score: `${Math.round(top.score)}%`,
    headline: `of employees agree: “${stripPeriod(top.text)}”`,
    body:
      `Our ${insight.title} results are a genuine strength — employees are especially positive that ` +
      `${joinClauses(highlights)}. Authentic, survey-backed proof worth celebrating and sharing.`,
    hashtags: hashtagsFor(insight.title),
  };
}

/** Templated fallback preview (no workbook evidence available). */
function buildBasicPreview(insight: TrustInsight): GeneratedPreview {
  const score = `${insight.companyScore}%`;
  return {
    score,
    headline: `${score} favourable on ${insight.title}.`,
    body:
      `Our ${insight.title} results are worth celebrating — ${score} favourable across our people. ` +
      `A genuine strength worth sharing with our community.`,
    hashtags: hashtagsFor(insight.title),
  };
}

function hashtagsFor(title: string): string[] {
  return ['#GreatPlaceToWork', `#${toHashtag(title)}`, '#EmployerBranding'];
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

/** Remove a trailing period/whitespace from a statement. */
function stripPeriod(text: string): string {
  return text.replace(/[.\s]+$/, '');
}

/** Oxford-style join: [a] → "a"; [a,b] → "a and b"; [a,b,c] → "a, b and c". */
function joinClauses(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

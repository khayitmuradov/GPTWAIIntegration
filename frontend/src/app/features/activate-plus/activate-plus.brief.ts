/**
 * Activate+ brief builder.
 *
 * The app has no general-purpose frontend prompt builder — Create Post sends the
 * raw composer text straight to the backend. This module is the ONE place that
 * turns Activate+ domain data into a natural-language prompt, so Activate+ can
 * pre-fill the Create Post composer.
 *
 * Pure and deterministic: no services, HTTP, DI, component state or side effects,
 * which makes it trivial to unit test (same inputs → same string).
 */
import { CompanyProfile, SuggestedPost, TrustInsight } from './activate-plus.models';
import { ParsedBenchmarkWorkbook, ParsedTrustIndexWorkbook } from './import/workbook.models';
import { BriefContext, buildBriefContext, formatEvidenceLine } from './activate-plus.brief-context';
import { formatBenchmarkLabel } from './benchmark/benchmark-label';

/**
 * Convert a company profile + the selected Trust Insight + its Suggested Post
 * into a single natural-language brief for Create Post.
 *
 * When the imported workbooks are supplied, the brief is ENRICHED with
 * supporting evidence (top strengths / bottom opportunities), the respondent
 * count, and the benchmark used. Without them it falls back to today's brief,
 * unchanged. The brief is generation-type agnostic (text / image / video), and
 * Create Post still owns the actual generation.
 */
export function buildActivatePlusBrief(
  company: CompanyProfile,
  insight: TrustInsight,
  suggestion: SuggestedPost,
  trustIndex?: ParsedTrustIndexWorkbook | null,
  benchmark?: ParsedBenchmarkWorkbook | null,
): string {
  const context =
    trustIndex && benchmark ? buildBriefContext(insight, trustIndex, benchmark) : null;

  return context
    ? buildEnrichedBrief(company, insight, suggestion, context)
    : buildBaseBrief(company, insight, suggestion);
}

/** Today's brief — used verbatim when no imported workbook data is available. */
function buildBaseBrief(
  company: CompanyProfile,
  insight: TrustInsight,
  suggestion: SuggestedPost,
): string {
  const { preview } = suggestion;

  return [
    `Company:`,
    `${company.name} — ${company.badgeLabel} (${company.certification})`,
    ``,
    `Insight:`,
    `${insight.title} (${suggestion.category})`,
    ``,
    `Company Score:`,
    `${insight.companyScore}% favorable`,
    ``,
    `Benchmark:`,
    `${insight.benchmarkScore}% sector average (${insight.comparisonText})`,
    ``,
    `Key message:`,
    preview.headline,
    ``,
    `Context:`,
    preview.body,
    ``,
    `Suggested hashtags:`,
    preview.hashtags.join(' '),
    ``,
    `Objective:`,
    `Create engaging, on-brand employer-branding content that celebrates this ` +
      `result and reinforces ${company.name} as a great place to work. Keep the ` +
      `tone proud, warm and professional. The same brief should work for a short ` +
      `text post, a social image, or a short promotional video.`,
  ].join('\n');
}

/** Brief enriched with supporting evidence from the imported workbooks. */
function buildEnrichedBrief(
  company: CompanyProfile,
  insight: TrustInsight,
  suggestion: SuggestedPost,
  context: BriefContext,
): string {
  const { preview } = suggestion;
  const benchmarkName = formatBenchmarkLabel(context.benchmarkLabel);

  const lines: string[] = [
    // Company name comes from the workbook; the badge is brand context. The
    // certification year is placeholder-only, so it is deliberately left out.
    `Company:`,
    `${company.name} — ${company.badgeLabel}`,
    ``,
    `Insight:`,
    insight.title,
    ``,
    `Company Score:`,
    `${insight.companyScore}% favourable`,
    ``,
    // Task 2: user-facing benchmark name — never "Prototype …".
    `Benchmark:`,
    benchmarkName
      ? `${insight.benchmarkScore}% favourable across the ${benchmarkName}`
      : `${insight.benchmarkScore}% favourable (sector benchmark)`,
  ];

  if (context.strengths.length > 0) {
    lines.push(``, `Strengths:`, ...context.strengths.map((e) => `• ${formatEvidenceLine(e)}`));
  }
  if (context.opportunities.length > 0) {
    lines.push(
      ``,
      `Opportunities:`,
      ...context.opportunities.map((e) => `• ${formatEvidenceLine(e)}`),
    );
  }
  if (context.respondentCount !== null) {
    lines.push(``, `Respondents:`, `${context.respondentCount} employees surveyed`);
  }

  lines.push(
    ``,
    `Key message:`,
    buildKeyMessage(context), // Task 3: from the strongest evidence
    ``,
    `Context:`,
    buildContextParagraph(insight, context, benchmarkName), // Task 4: score + benchmark + evidence
    ``,
    `Suggested hashtags:`,
    preview.hashtags.join(' '),
    ``,
    `Objective:`,
    `Create engaging employer-branding content celebrating ${company.name}'s strongest ` +
      `workplace-culture results. Highlight the authentic strengths above, backed by employee ` +
      `survey data, and frame any opportunities positively. Maintain a warm, professional, ` +
      `trustworthy tone. The content should work for text, image or video generation.`,
  );

  return lines.join('\n');
}

/** Task 3 — a natural, deterministic key message from the top strengths. */
function buildKeyMessage(context: BriefContext): string {
  const quoted = context.strengths.map((e) => quote(e.text));
  return `Our people most strongly agree: ${joinClauses(quoted)}.`;
}

/**
 * Context paragraph — the numbers/positioning, stated honestly. Delta-aware (it
 * never claims a result is "above" the benchmark when it isn't) and it does NOT
 * re-quote the strengths (the Key message already lists them).
 */
function buildContextParagraph(
  insight: TrustInsight,
  context: BriefContext,
  benchmarkName: string | null,
): string {
  const bench = benchmarkName ?? 'the sector benchmark';
  const delta = insight.companyScore - insight.benchmarkScore;
  const positioning =
    delta > 0
      ? `${delta}pp above ${bench} (${insight.benchmarkScore}%)`
      : delta === 0
        ? `level with ${bench} (${insight.benchmarkScore}%)`
        : `measured against ${bench} at ${insight.benchmarkScore}%`;
  const respondents =
    context.respondentCount !== null ? `${context.respondentCount} employees surveyed` : 'the survey';
  return `Across the ${insight.title} dimension, ${insight.companyScore}% of ${respondents} responded favourably — ${positioning}.`;
}

/** Single-quote a statement (single quotes avoid clashing with embedded double quotes). */
function quote(text: string): string {
  return `'${text.replace(/[.\s]+$/, '')}'`;
}

/** Oxford-style join: [a] → "a"; [a,b] → "a and b"; [a,b,c] → "a, b and c". */
function joinClauses(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

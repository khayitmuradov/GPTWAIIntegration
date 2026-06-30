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

/**
 * Convert a company profile + the selected Trust Insight + its Suggested Post
 * into a single natural-language brief for Create Post.
 *
 * The brief is generation-type agnostic: it describes the company, the result
 * and the objective in plain language, so the same string works as-is for a
 * Text post, an Image, or a Video. Create Post owns the actual generation.
 */
export function buildActivatePlusBrief(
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

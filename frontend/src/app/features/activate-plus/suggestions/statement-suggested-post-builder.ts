/**
 * Statement-driven suggested-post builder. Pure TypeScript — no Angular, no
 * services, no I/O, no randomness. Turns the strongest statements (from the
 * StatementHighlights) into SuggestedPost[] for the new statement-centric UX.
 *
 *   StatementHighlights → SuggestedPost[]   (one per top statement)
 *
 * The preview is built directly from each StatementScore; the source score is
 * carried on the post (reused, not duplicated) so downstream can use it.
 */
import { CompanyProfile, GeneratedPreview, SuggestedPost } from '../activate-plus.models';
import { StatementScore } from '../calculation/statement-score-builder';
import { StatementHighlights } from '../calculation/statement-highlight-builder';

/** How many of the strongest statements become suggested posts. */
const MAX_POSTS = 10;

interface TitleRule {
  readonly match: RegExp;
  readonly title: string;
  readonly category: string;
}

/** Deterministic title mapping by statement wording — first match wins. */
const TITLE_RULES: readonly TitleRule[] = [
  { match: /physically safe|safe place to work/i, title: 'Celebrate workplace safety', category: 'Wellbeing' },
  { match: /balance.*(work|personal) life|work[-\s]?life/i, title: 'Showcase work-life balance', category: 'Wellbeing' },
  { match: /make a difference|special meaning|not "just a job"|meaningful/i, title: 'Recognise meaningful work', category: 'Pride' },
  { match: /involve.*decisions|seeks and responds|suggestions and ideas|encouraged.*(new|better) ways|responsib/i, title: 'Highlight employee empowerment', category: 'Respect' },
  { match: /proud|sense of pride/i, title: 'Share employee pride', category: 'Pride' },
  { match: /honest|integrity|ethical|acts? honestly|morally/i, title: 'Recognise ethical leadership', category: 'Credibility' },
  { match: /welcomed|feel right at home|made to feel/i, title: 'Highlight a welcoming culture', category: 'Camaraderie' },
  { match: /resources|equipment/i, title: 'Highlight employee support', category: 'Respect' },
  { match: /appreciation|special recognition|recogni[sz]e/i, title: 'Celebrate recognition', category: 'Respect' },
  { match: /training|development|professionally/i, title: 'Champion growth & development', category: 'Respect' },
  { match: /adapt to changes|innovat|new and better ways/i, title: 'Celebrate adaptability', category: 'Innovation' },
  { match: /fair|fairly|favor|favour/i, title: 'Highlight fairness at work', category: 'Fairness' },
  { match: /community|contribute/i, title: 'Share our community impact', category: 'Pride' },
];

const FALLBACK = { title: 'Celebrate employee experience', category: 'Employee experience' };

/**
 * Build one SuggestedPost per strongest statement (deterministic; top 10). The
 * optional company + benchmark name enrich the preview copy.
 */
export function buildStatementSuggestedPosts(
  highlights: StatementHighlights,
  company: CompanyProfile | null = null,
  benchmarkName = '',
  dimensionByStatement: Map<number, string> | null = null,
): SuggestedPost[] {
  return highlights.strongestStatements.slice(0, MAX_POSTS).map((statement) => {
    const { title, category } = titleFor(statement.text);
    const id = `stmt-${statement.stmtNum}`;
    return {
      id,
      title,
      category,
      insightId: id, // statement-driven posts have no dimension insight
      // The Focus Area (dimension) this statement rolls up into, so prompt
      // generation reads that dimension's real score/comparison — not a fallback.
      dimensionId: dimensionByStatement?.get(statement.stmtNum) ?? null,
      preview: buildStatementPreview(statement, company, benchmarkName),
      statement,
    };
  });
}

/** Deterministic title/category from the statement wording, with a fallback. */
function titleFor(text: string): { title: string; category: string } {
  const rule = TITLE_RULES.find((r) => r.match.test(text));
  return rule ? { title: rule.title, category: rule.category } : FALLBACK;
}

/**
 * Richer, fully deterministic preview from the statement + company + benchmark.
 * Headline leads with the specific claim; the body is an opening / supporting /
 * closing paragraph (rendered via the card's pre-line wrapping). No AI.
 */
function buildStatementPreview(
  statement: StatementScore,
  company: CompanyProfile | null,
  benchmarkName: string,
): GeneratedPreview {
  const { clientPct, benchmarkPct, delta } = statement;
  const claim = stripPeriod(statement.text);
  const companyName = company?.name?.trim() || 'our organisation';
  const badge = company?.badgeLabel?.trim() || 'great place to work';
  const benchName = benchmarkName.trim() || 'the sector benchmark';

  const supporting =
    delta > 0
      ? `That's ${delta} percentage points above ${benchName} (${benchmarkPct}% favourable) — a genuine, survey-backed strength, not a slogan.`
      : delta === 0
        ? `That's right in line with ${benchName} (${benchmarkPct}% favourable) — a genuine, survey-backed result.`
        : `Measured honestly against ${benchName} (${benchmarkPct}% favourable), it's real feedback straight from the people who work here.`;

  const body = [
    `At ${companyName}, ${clientPct}% of our people agree with a simple statement: “${claim}.”`,
    supporting,
    `This is what makes ${companyName} a ${badge} — and it starts with listening to the people who work here.`,
  ].join('\n\n');

  return {
    score: `${clientPct}%`,
    headline: `of our people agree: “${claim}”`,
    body,
    // Kept identical to before: the Create Content brief reads preview.hashtags,
    // so leaving these unchanged keeps prompt generation byte-for-byte the same.
    hashtags: ['#GreatPlaceToWork', '#EmployerBrand'],
  };
}

/** Remove a trailing period/whitespace from a statement. */
function stripPeriod(text: string): string {
  return text.replace(/[.\s]+$/, '');
}

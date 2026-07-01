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
import { GeneratedPreview, SuggestedPost } from '../activate-plus.models';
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

/** Build one SuggestedPost per strongest statement (deterministic; top 10). */
export function buildStatementSuggestedPosts(highlights: StatementHighlights): SuggestedPost[] {
  return highlights.strongestStatements.slice(0, MAX_POSTS).map((statement) => {
    const { title, category } = titleFor(statement.text);
    const id = `stmt-${statement.stmtNum}`;
    return {
      id,
      title,
      category,
      insightId: id, // statement-driven posts have no dimension insight
      preview: buildPreview(statement),
      statement,
    };
  });
}

/** Deterministic title/category from the statement wording, with a fallback. */
function titleFor(text: string): { title: string; category: string } {
  const rule = TITLE_RULES.find((r) => r.match.test(text));
  return rule ? { title: rule.title, category: rule.category } : FALLBACK;
}

/** Preview built straight from the StatementScore (client % + statement text). */
function buildPreview(statement: StatementScore): GeneratedPreview {
  return {
    score: `${statement.clientPct}%`,
    headline: 'of employees agree:',
    body: statement.text,
    hashtags: ['#GreatPlaceToWork', '#EmployerBrand'],
  };
}

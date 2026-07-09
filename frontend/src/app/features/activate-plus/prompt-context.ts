/**
 * Pure builder for the Activate+ prompt context sent to the backend. Extracted from
 * ActivatePlusStore so the dimension-resolution rule can be unit-tested without a
 * TestBed. No Angular, no signals, no I/O.
 */
import { ActivatePlusViewModel } from './activate-plus.models';
import { ActivatePlusPromptContext } from '../../core/models/prompt.models';
import { BrandProfile } from '../../core/models/brand-profile.models';

/**
 * Build the prompt context from the view model + the resolved benchmark name.
 *
 * The dimension is resolved by the selected suggestion's OWN Focus Area
 * (`dimensionId`). When it doesn't resolve to an insight, the dimension fields are
 * sent as null rather than falling back to another dimension's numbers.
 */
export function buildPromptContext(
  vm: ActivatePlusViewModel,
  benchmarkName: string,
  brandProfile: BrandProfile | null = null,
): ActivatePlusPromptContext {
  const suggestion = vm.selectedSuggestion;
  const insight = suggestion.dimensionId
    ? vm.insights.find((i) => i.id === suggestion.dimensionId) ?? null
    : null;

  const statement = suggestion.statement;

  return {
    company: vm.company.name,
    benchmarkName,
    selectedStatement: statement
      ? {
          text: statement.text,
          clientPct: statement.clientPct,
          benchmarkPct: statement.benchmarkPct,
          deltaPp: statement.delta,
        }
      : null,
    dimensionScore: insight?.companyScore ?? null,
    dimensionName: insight?.title ?? null,
    comparisonText: insight?.comparisonText ?? null,
    suggestion: {
      title: suggestion.title,
      category: suggestion.category ?? null,
    },
    brandProfile,
  };
}

/**
 * Company profile builder. Pure — no Angular, no services, no side effects.
 *
 * Maps the imported Trust Index workbook's Client Info into a CompanyProfile,
 * falling back to the placeholder profile for any field the workbook doesn't
 * provide. The demo Client Info sheet supplies only the company name; there is
 * no certification/badge column, so those fall back gracefully.
 */
import { CompanyProfile } from './activate-plus.models';
import { TrustIndexClientInfo } from './import/workbook.models';

export function buildCompanyProfile(
  client: TrustIndexClientInfo | null | undefined,
  fallback: CompanyProfile,
): CompanyProfile {
  const name = client?.clientName?.trim();
  return {
    name: name && name.length > 0 ? name : fallback.name,
    // Not present in the Client Info sheet — fall back to the brand defaults.
    certification: fallback.certification,
    badgeLabel: fallback.badgeLabel,
  };
}

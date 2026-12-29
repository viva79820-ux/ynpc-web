import { casesPreparingResponse, casesQuery, isPostgresCasesConfigured } from '../../../lib/cases-source.js';
import { handlePublicInstallationCaseList } from '../../../postgres/public-installation-cases-http.js';

export async function GET(request) {
  if (!isPostgresCasesConfigured()) return casesPreparingResponse();
  return handlePublicInstallationCaseList(casesQuery(), request);
}

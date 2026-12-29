import { casesPreparingResponse, casesQuery, isPostgresCasesConfigured } from '../../../../lib/cases-source.js';
import { handlePublicInstallationCaseDetail } from '../../../../postgres/public-installation-cases-http.js';

export async function GET(request, { params }) {
  if (!isPostgresCasesConfigured()) return casesPreparingResponse();
  const { id } = await params;
  return handlePublicInstallationCaseDetail(casesQuery(), request, id);
}

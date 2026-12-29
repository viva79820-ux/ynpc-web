import { authUnavailableResponse, isAuthConfigured } from '../../../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../../../lib/auth-pool.js';
import { casesPreparingResponse, isPostgresCasesConfigured } from '../../../../../../lib/cases-source.js';
import { requireStaff } from '../../../../../../lib/staff-auth.js';
import { handleInstallationCaseDraftGet } from '../../../../../../postgres/handle-installation-case-draft-get.js';

export async function GET(request, { params }) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  if (!isPostgresCasesConfigured()) return casesPreparingResponse();

  const { id } = await params;
  const result = await handleInstallationCaseDraftGet({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
    id,
  });
  return Response.json(result.body, {
    status: result.status,
    headers: { 'cache-control': 'no-store' },
  });
}

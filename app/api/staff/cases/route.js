import { authUnavailableResponse, isAuthConfigured } from '../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../lib/auth-pool.js';
import { casesPreparingResponse, isPostgresCasesConfigured } from '../../../../lib/cases-source.js';
import { requireStaff } from '../../../../lib/staff-auth.js';
import { handleInstallationCaseList } from '../../../../postgres/handle-installation-case-list.js';

export async function GET(request) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  if (!isPostgresCasesConfigured()) return casesPreparingResponse();

  const url = new URL(request.url);
  const result = await handleInstallationCaseList({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
    status: url.searchParams.get('status'),
    title: url.searchParams.get('title'),
    offset: url.searchParams.get('offset'),
  });
  return Response.json(result.body, {
    status: result.status,
    headers: { 'cache-control': 'no-store' },
  });
}

import { authUnavailableResponse, isAuthConfigured } from '../../../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../../../lib/auth-pool.js';
import {
  casesPreparingResponse,
  isPostgresCasePhotosConfigured,
  isPostgresCasesConfigured,
} from '../../../../../../lib/cases-source.js';
import { requireStaff } from '../../../../../../lib/staff-auth.js';
import { installationCasePhotoExists } from '../../../../../../lib/installation-case-photo.js';
import { handleInstallationCasePublication } from '../../../../../../postgres/handle-installation-case-publication.js';

export async function POST(request, { params }) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  if (!isPostgresCasesConfigured()) return casesPreparingResponse();

  const { id } = await params;
  const result = await handleInstallationCasePublication({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
    id,
    nextStatus: 'published',
    photoExists: isPostgresCasePhotosConfigured() ? installationCasePhotoExists : undefined,
  });
  return Response.json(result.body, {
    status: result.status,
    headers: { 'cache-control': 'no-store' },
  });
}

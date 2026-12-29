import { authUnavailableResponse, isAuthConfigured } from '../../../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../../../lib/auth-pool.js';
import {
  casePhotoRoot,
  casesPreparingResponse,
  isPostgresCasePhotosConfigured,
  isPostgresCasesConfigured,
} from '../../../../../../lib/cases-source.js';
import { requireStaff } from '../../../../../../lib/staff-auth.js';
import { handleInstallationCasePublication } from '../../../../../../postgres/handle-installation-case-publication.js';
import { createReadPhoto } from '../../../../../../postgres/read-installation-case-photo.js';

export async function POST(request, { params }) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  if (!isPostgresCasesConfigured()) return casesPreparingResponse();

  const { id } = await params;
  const readPhoto = isPostgresCasePhotosConfigured()
    ? createReadPhoto(casePhotoRoot())
    : null;
  const result = await handleInstallationCasePublication({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
    id,
    nextStatus: 'published',
    photoExists: readPhoto
      ? async (photoPath) => Boolean(await readPhoto(photoPath))
      : undefined,
  });
  return Response.json(result.body, {
    status: result.status,
    headers: { 'cache-control': 'no-store' },
  });
}

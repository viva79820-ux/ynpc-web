import { authUnavailableResponse, isAuthConfigured } from '../../../../../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../../../../../lib/auth-pool.js';
import {
  casePhotoRoot,
  casesPreparingResponse,
  isPostgresCasePhotosConfigured,
} from '../../../../../../../../lib/cases-source.js';
import { requireStaff } from '../../../../../../../../lib/staff-auth.js';
import { handleInstallationCaseDraftPhotoGet } from '../../../../../../../../postgres/handle-installation-case-draft-photo-get.js';
import { createReadPhoto } from '../../../../../../../../postgres/read-installation-case-photo.js';

export async function GET(request, { params }) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  if (!isPostgresCasePhotosConfigured()) return casesPreparingResponse();

  const { id, index } = await params;
  return handleInstallationCaseDraftPhotoGet({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
    readPhoto: createReadPhoto(casePhotoRoot()),
    id,
    index,
  });
}

import {
  casePhotoRoot,
  casesPreparingResponse,
  casesQuery,
  isPostgresCasePhotosConfigured,
} from '../../../../../../lib/cases-source.js';
import { handlePublicInstallationCasePhoto } from '../../../../../../postgres/public-installation-case-photo-http.js';
import { createReadPhoto } from '../../../../../../postgres/read-installation-case-photo.js';

export async function GET(request, { params }) {
  if (!isPostgresCasePhotosConfigured()) return casesPreparingResponse();
  const { id, index } = await params;
  return handlePublicInstallationCasePhoto(
    casesQuery(),
    createReadPhoto(casePhotoRoot()),
    request,
    id,
    index,
  );
}

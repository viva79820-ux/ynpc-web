import { authUnavailableResponse, isAuthConfigured } from '../../../../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../../../../lib/auth-pool.js';
import {
  casePhotoRoot,
  casesPreparingResponse,
  isPostgresCasePhotosConfigured,
  isPostgresCasesConfigured,
} from '../../../../../../../lib/cases-source.js';
import {
  MAX_CASE_PHOTO_BYTES,
  removeInstallationCasePhoto,
  saveInstallationCasePhoto,
} from '../../../../../../../lib/installation-case-photo.js';
import { requireStaff } from '../../../../../../../lib/staff-auth.js';
import { handleInstallationCaseDraftPhotoUpload } from '../../../../../../../postgres/handle-installation-case-draft-photo-upload.js';

export async function POST(request, { params }) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  if (!isPostgresCasesConfigured()) return casesPreparingResponse();

  const access = await requireStaff(request.headers);
  if (!access.ok) {
    return Response.json({ ok: false }, { status: access.status, headers: { 'cache-control': 'no-store' } });
  }
  if (!isPostgresCasePhotosConfigured()) {
    return Response.json(
      { ok: false, message: '사진 저장소 설정이 필요합니다.' },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    );
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ ok: false, message: '요청이 올바르지 않습니다.' }, { status: 400 });
  }

  const file = form.get('file');
  if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
    return Response.json({ ok: false, message: '사진 파일이 필요합니다.' }, { status: 400 });
  }
  if (typeof file.size === 'number' && file.size > MAX_CASE_PHOTO_BYTES) {
    return Response.json({ ok: false, message: '사진 용량이 너무 큽니다.' }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const { id } = await params;
  const root = casePhotoRoot();
  const result = await handleInstallationCaseDraftPhotoUpload({
    requireStaff: async () => access,
    pool: getAuthPool(),
    headers: request.headers,
    id,
    bytes,
    savePhoto: (caseId, photoBytes) => saveInstallationCasePhoto(caseId, photoBytes, root),
    removePhoto: (photoPath) => removeInstallationCasePhoto(photoPath, root),
  });
  return Response.json(result.body, {
    status: result.status,
    headers: { 'cache-control': 'no-store' },
  });
}

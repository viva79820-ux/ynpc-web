import { authUnavailableResponse, isAuthConfigured } from '../../../../../lib/auth-config.js';
import { getAuthPool } from '../../../../../lib/auth-pool.js';
import {
  casePhotoRoot,
  casesPreparingResponse,
  isPostgresCasePhotosConfigured,
  isPostgresCasesConfigured,
} from '../../../../../lib/cases-source.js';
import { requireStaff } from '../../../../../lib/staff-auth.js';
import { handleInstallationCaseEdit } from '../../../../../postgres/handle-installation-case-edit.js';
import { handleInstallationCaseStaffGet } from '../../../../../postgres/handle-installation-case-staff-get.js';
import { createReadPhoto } from '../../../../../postgres/read-installation-case-photo.js';

export async function GET(request, { params }) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  if (!isPostgresCasesConfigured()) return casesPreparingResponse();

  const { id } = await params;
  const result = await handleInstallationCaseStaffGet({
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

export async function POST(request, { params }) {
  if (!isAuthConfigured()) return authUnavailableResponse();
  if (!isPostgresCasesConfigured()) return casesPreparingResponse();

  let input;
  try {
    input = await request.json();
  } catch {
    return Response.json({ ok: false, message: '요청이 올바르지 않습니다.' }, { status: 400 });
  }

  const { id } = await params;
  const readPhoto = isPostgresCasePhotosConfigured()
    ? createReadPhoto(casePhotoRoot())
    : null;
  const result = await handleInstallationCaseEdit({
    requireStaff,
    pool: getAuthPool(),
    headers: request.headers,
    id,
    input,
    photoExists: readPhoto
      ? async (photoPath) => Boolean(await readPhoto(photoPath))
      : undefined,
  });
  return Response.json(result.body, {
    status: result.status,
    headers: { 'cache-control': 'no-store' },
  });
}

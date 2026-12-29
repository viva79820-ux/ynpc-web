/** 초안 사례에 저장된 사진 참조를 한 장 추가한다. 파일 저장이 끝난 뒤에만 호출한다. */

const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');
const PHOTO_PATH = /^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|webp)$/;

function fail(message, code = 'CASE_PHOTO_INVALID') {
  const error = new Error(message);
  error.code = code;
  throw error;
}

function rowsOf(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.rows)) return result.rows;
  throw new Error('DB 실행기 결과를 읽을 수 없습니다.');
}

export async function addInstallationCaseDraftPhoto(query, caseId, photoPath) {
  if (typeof query !== 'function') fail('DB 실행기가 필요합니다.');
  const id = String(caseId ?? '');
  if (!isUuid(id)) fail('사례 ID가 올바르지 않습니다.');
  const path = String(photoPath ?? '');
  if (!PHOTO_PATH.test(path) || path.split('/')[0] !== id) fail('사진 참조가 올바르지 않습니다.');

  await query('BEGIN');
  try {
    const existing = rowsOf(
      await query(
        'select id, status, photo_paths from public.installation_cases where id = $1 for update',
        [id],
      ),
    );
    if (!existing[0] || existing[0].status !== 'draft') {
      fail('초안을 찾을 수 없습니다.', 'CASE_DRAFT_NOT_FOUND');
    }
    const paths = Array.isArray(existing[0].photo_paths) ? existing[0].photo_paths : [];
    if (paths.length >= 10) fail('사진은 대표 사진을 포함해 최대 10장까지 등록합니다.');
    if (paths.includes(path)) fail('사진 참조가 중복되었습니다.');

    await query(
      `update public.installation_cases
       set photo_paths = $2
       where id = $1 and status = 'draft'`,
      [id, [...paths, path]],
    );
    const saved = rowsOf(
      await query(
        'select id, status, photo_paths from public.installation_cases where id = $1',
        [id],
      ),
    );
    await query('COMMIT');
    return {
      id: saved[0].id,
      status: saved[0].status,
      photo_paths: saved[0].photo_paths,
    };
  } catch (error) {
    try {
      await query('ROLLBACK');
    } catch {
      // Keep the original error if the connection is already gone.
    }
    throw error;
  }
}

export async function readInstallationCaseDraftPhotoState(query, caseId) {
  if (typeof query !== 'function') fail('DB 실행기가 필요합니다.');
  const id = String(caseId ?? '');
  if (!isUuid(id)) fail('사례 ID가 올바르지 않습니다.');
  const rows = rowsOf(
    await query(
      'select id, status, photo_paths from public.installation_cases where id = $1',
      [id],
    ),
  );
  if (!rows[0] || rows[0].status !== 'draft') {
    fail('초안을 찾을 수 없습니다.', 'CASE_DRAFT_NOT_FOUND');
  }
  return {
    id: rows[0].id,
    status: rows[0].status,
    photo_paths: Array.isArray(rows[0].photo_paths) ? rows[0].photo_paths : [],
  };
}

/** 직원 공개·비공개 사례 사진 업로드. 파일만 저장하고 사진 참조는 바꾸지 않는다. */

import {
  detectCasePhotoType,
  MAX_CASE_PHOTO_BYTES,
} from '../lib/installation-case-photo.js';

const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');

function jsonResult(status, body) {
  return { status, body };
}

function denied(access) {
  const status = access?.status === 403 ? 403 : 401;
  return jsonResult(status, { ok: false });
}

function queryOn(client) {
  return (sql, params) => client.query(sql, params);
}

function rowsOf(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.rows)) return result.rows;
  throw new Error('DB 실행기 결과를 읽을 수 없습니다.');
}

export async function handleInstallationCasePhotoUpload({
  requireStaff,
  pool,
  headers,
  id,
  bytes,
  savePhoto,
} = {}) {
  if (typeof requireStaff !== 'function') {
    return jsonResult(500, { ok: false });
  }

  let access;
  try {
    access = await requireStaff(headers);
  } catch {
    return jsonResult(500, { ok: false });
  }
  if (!access?.ok) return denied(access);

  const caseId = String(id ?? '');
  if (!isUuid(caseId)) {
    return jsonResult(400, { ok: false, message: '사례 ID가 올바르지 않습니다.' });
  }
  if (!bytes || !bytes.byteLength) {
    return jsonResult(400, { ok: false, message: '사진 파일이 필요합니다.' });
  }
  if (bytes.byteLength > MAX_CASE_PHOTO_BYTES) {
    return jsonResult(400, { ok: false, message: '사진 용량이 너무 큽니다.' });
  }
  if (!detectCasePhotoType(bytes)) {
    return jsonResult(400, { ok: false, message: 'JPG, PNG, WebP 사진만 올릴 수 있습니다.' });
  }
  if (typeof savePhoto !== 'function') {
    return jsonResult(503, { ok: false, message: '사진 저장소 설정이 필요합니다.' });
  }
  if (!pool || typeof pool.connect !== 'function') {
    return jsonResult(500, { ok: false });
  }

  let client;
  try {
    client = await pool.connect();
    const rows = rowsOf(
      await queryOn(client)(
        'select id, status from public.installation_cases where id = $1',
        [caseId],
      ),
    );
    if (!rows[0]) {
      return jsonResult(404, { ok: false, message: '시공사례가 없습니다.' });
    }
    if (rows[0].status !== 'published' && rows[0].status !== 'private') {
      return jsonResult(400, { ok: false, message: '공개·비공개 사례만 사진을 추가합니다.' });
    }

    try {
      const savedFile = await savePhoto(caseId, bytes);
      const photoPath = savedFile?.photoPath || '';
      if (!photoPath) return jsonResult(500, { ok: false });
      return jsonResult(200, { ok: true, photoPath });
    } catch (error) {
      if (error?.code === 'CASE_PHOTO_INVALID') {
        return jsonResult(400, { ok: false, message: error.message });
      }
      return jsonResult(500, { ok: false });
    }
  } catch {
    return jsonResult(500, { ok: false });
  } finally {
    if (client) client.release();
  }
}

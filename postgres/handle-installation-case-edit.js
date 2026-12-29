/** 직원 공개·비공개 시공사례 본문 수정 요청. 권한을 먼저 확인한 뒤 연결 하나를 빌린다. */

import { saveInstallationCaseEdit } from './save-installation-case-edit.js';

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

export async function handleInstallationCaseEdit({
  requireStaff,
  pool,
  headers,
  id,
  input,
  photoExists,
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

  if (!isUuid(id)) {
    return jsonResult(400, { ok: false, message: '사례 ID가 올바르지 않습니다.' });
  }
  if (input?.id != null && input.id !== '' && String(input.id) !== id) {
    return jsonResult(400, { ok: false, message: '사례 ID가 올바르지 않습니다.' });
  }
  if (!pool || typeof pool.connect !== 'function') {
    return jsonResult(500, { ok: false });
  }

  let client;
  try {
    client = await pool.connect();
    const saved = await saveInstallationCaseEdit(queryOn(client), {
      id,
      input,
      photoExists,
    });
    return jsonResult(200, { ok: true, case: saved });
  } catch (error) {
    if (error?.code === 'CASE_EDIT_INVALID') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    if (error?.code === 'CASE_EDIT_MISSING') {
      return jsonResult(404, { ok: false, message: error.message });
    }
    if (error?.code === 'CASE_EDIT_NOT_READY') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    if (error?.code === 'CASE_EDIT_PHOTOS') {
      return jsonResult(503, { ok: false, message: error.message });
    }
    return jsonResult(500, { ok: false });
  } finally {
    if (client) client.release();
  }
}

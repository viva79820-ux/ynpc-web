/** 직원 시공사례 공개·비공개 요청. 권한을 먼저 확인한 뒤 연결 하나를 빌린다. */

import { changeInstallationCasePublication } from './change-installation-case-publication.js';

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

export async function handleInstallationCasePublication({
  requireStaff,
  pool,
  headers,
  id,
  nextStatus,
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
  if (nextStatus !== 'published' && nextStatus !== 'private') {
    return jsonResult(400, { ok: false, message: '공개 상태가 올바르지 않습니다.' });
  }
  if (nextStatus === 'published' && typeof photoExists !== 'function') {
    return jsonResult(503, { ok: false, message: '사진 저장 설정이 필요합니다.' });
  }
  if (!pool || typeof pool.connect !== 'function') {
    return jsonResult(500, { ok: false });
  }

  let client;
  try {
    client = await pool.connect();
    const saved = await changeInstallationCasePublication(queryOn(client), {
      id,
      nextStatus,
      photoExists,
    });
    return jsonResult(200, { ok: true, case: saved });
  } catch (error) {
    if (error?.code === 'CASE_PUBLISH_INVALID') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    if (error?.code === 'CASE_PUBLISH_MISSING') {
      return jsonResult(404, { ok: false, message: error.message });
    }
    if (error?.code === 'CASE_PUBLISH_NOT_READY') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    return jsonResult(500, { ok: false });
  } finally {
    if (client) client.release();
  }
}

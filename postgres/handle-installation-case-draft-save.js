/** 직원 시공사례 임시저장 요청. 직원 화면과 운영 DB는 연결하지 않는다. */

import { saveInstallationCaseDraft } from './save-installation-case-draft.js';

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

export async function handleInstallationCaseDraftSave({
  requireStaff,
  pool,
  headers,
  input,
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

  if (!pool || typeof pool.connect !== 'function') {
    return jsonResult(500, { ok: false });
  }

  let client;
  try {
    client = await pool.connect();
    const saved = await saveInstallationCaseDraft(queryOn(client), input);
    return jsonResult(200, { ok: true, case: saved });
  } catch (error) {
    if (error?.code === 'CASE_DRAFT_INVALID') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    if (error?.code === 'CASE_DRAFT_MISSING') {
      return jsonResult(404, { ok: false, message: error.message });
    }
    return jsonResult(500, { ok: false });
  } finally {
    if (client) client.release();
  }
}

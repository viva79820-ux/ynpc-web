/** 직원 시공사례 목록 요청. 권한을 먼저 확인한 뒤 연결 하나를 빌린다. */

import { listInstallationCases } from './list-installation-cases.js';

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

export async function handleInstallationCaseList({
  requireStaff,
  pool,
  headers,
  status,
  title,
  offset,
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
    const listed = await listInstallationCases(queryOn(client), { status, title, offset });
    return jsonResult(200, { ok: true, items: listed.items, hasMore: listed.hasMore });
  } catch (error) {
    if (error?.code === 'CASE_LIST_INVALID') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    return jsonResult(500, { ok: false });
  } finally {
    if (client) client.release();
  }
}

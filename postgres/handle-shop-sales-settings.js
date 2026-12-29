/** 직원 판매 기준 조회·저장 요청. 권한을 먼저 확인한 뒤 연결 하나를 빌린다. */

import { getShopSalesSettings, saveShopSalesSettings } from './shop-sales-settings.js';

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

async function withStaffClient({ requireStaff, pool, headers }, run) {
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
    return await run(queryOn(client));
  } catch (error) {
    if (error?.code === 'SHOP_SETTINGS_INVALID') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    return jsonResult(500, { ok: false });
  } finally {
    if (client) client.release();
  }
}

export async function handleShopSalesSettingsGet({ requireStaff, pool, headers } = {}) {
  return withStaffClient({ requireStaff, pool, headers }, async (query) => {
    const settings = await getShopSalesSettings(query);
    return jsonResult(200, { ok: true, settings });
  });
}

export async function handleShopSalesSettingsSave({ requireStaff, pool, headers, input } = {}) {
  return withStaffClient({ requireStaff, pool, headers }, async (query) => {
    const settings = await saveShopSalesSettings(query, input);
    return jsonResult(200, { ok: true, settings });
  });
}

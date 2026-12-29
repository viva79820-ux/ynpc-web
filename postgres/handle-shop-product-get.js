/** 직원 상품 조회 요청. 권한을 먼저 확인한 뒤 연결 하나를 빌린다. */

import { getShopProductForStaff } from './get-shop-product-draft.js';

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

export async function handleShopProductGet({ requireStaff, pool, headers, id } = {}) {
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
    const product = await getShopProductForStaff(queryOn(client), id);
    return jsonResult(200, { ok: true, product });
  } catch (error) {
    if (error?.code === 'SHOP_DRAFT_INVALID') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    if (error?.code === 'SHOP_DRAFT_NOT_FOUND') {
      return jsonResult(404, { ok: false, message: error.message });
    }
    return jsonResult(500, { ok: false });
  } finally {
    if (client) client.release();
  }
}

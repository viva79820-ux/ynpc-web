/** 직원 상품 목록 요청. 권한을 먼저 확인한 뒤 연결 하나를 빌린다. */

import { listShopProducts } from './list-shop-products.js';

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

export async function handleShopProductList({ requireStaff, pool, headers } = {}) {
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
    const products = await listShopProducts(queryOn(client));
    return jsonResult(200, { ok: true, products });
  } catch {
    return jsonResult(500, { ok: false });
  } finally {
    if (client) client.release();
  }
}

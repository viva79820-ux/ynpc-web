/** 직원 상품 복사 요청. 권한을 먼저 확인한 뒤 연결 하나를 빌린다. */

import { copyShopProduct } from './copy-shop-product.js';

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

function publicProduct(saved) {
  return {
    id: saved?.id,
    status: saved?.status,
    stock_qty: saved?.stock_qty,
    use_options: saved?.use_options,
    total_stock: saved?.total_stock,
    sold_out: saved?.sold_out,
  };
}

export async function handleShopProductCopy({ requireStaff, pool, headers, id } = {}) {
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
    return jsonResult(400, { ok: false, message: '상품 ID가 올바르지 않습니다.' });
  }
  if (!pool || typeof pool.connect !== 'function') {
    return jsonResult(500, { ok: false });
  }

  let client;
  try {
    client = await pool.connect();
    const saved = await copyShopProduct(queryOn(client), id);
    return jsonResult(200, { ok: true, product: publicProduct(saved) });
  } catch (error) {
    if (error?.code === 'SHOP_COPY_INVALID') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    if (error?.code === 'SHOP_COPY_NOT_FOUND') {
      return jsonResult(404, { ok: false, message: error.message });
    }
    return jsonResult(500, { ok: false });
  } finally {
    if (client) client.release();
  }
}

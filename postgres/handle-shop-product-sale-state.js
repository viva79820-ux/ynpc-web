/** 직원 상품 판매 시작·중지 요청. 고객 쇼핑 화면은 연결하지 않는다. */

import { changeShopProductSaleState } from './change-shop-product-sale-state.js';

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
    total_stock: saved?.total_stock,
    sold_out: saved?.sold_out,
    sale_started_at: saved?.sale_started_at,
  };
}

export async function handleShopProductSaleState({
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
    return jsonResult(400, { ok: false, message: '상품 ID가 올바르지 않습니다.' });
  }
  if (nextStatus !== 'on_sale' && nextStatus !== 'stopped') {
    return jsonResult(400, { ok: false, message: '판매 상태가 올바르지 않습니다.' });
  }
  if (nextStatus === 'on_sale' && typeof photoExists !== 'function') {
    return jsonResult(503, { ok: false, message: '사진 저장 설정이 필요합니다.' });
  }
  if (!pool || typeof pool.connect !== 'function') {
    return jsonResult(500, { ok: false });
  }

  let client;
  try {
    client = await pool.connect();
    const saved = await changeShopProductSaleState(queryOn(client), {
      id,
      nextStatus,
      photoExists,
    });
    return jsonResult(200, { ok: true, product: publicProduct(saved) });
  } catch (error) {
    if (error?.code === 'SHOP_SALE_INVALID') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    if (error?.code === 'SHOP_SALE_MISSING') {
      return jsonResult(404, { ok: false });
    }
    if (error?.code === 'SHOP_SALE_NOT_READY') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    return jsonResult(500, { ok: false });
  } finally {
    if (client) client.release();
  }
}

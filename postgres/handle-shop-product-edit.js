/** 판매 중·중지 상품 수정 요청. 권한을 먼저 확인한 뒤 연결 하나를 빌린다. */

import { saveShopProductEdit } from './save-shop-product-edit.js';

const PUBLIC_PRODUCT_KEYS = [
  'id',
  'status',
  'name',
  'price_won',
  'stock_qty',
  'use_options',
  'total_stock',
  'sold_out',
  'sale_started_at',
  'options',
  'photos',
];

function jsonResult(status, body) {
  return { status, body };
}

function denied(access) {
  const status = access?.status === 403 ? 403 : 401;
  return jsonResult(status, { ok: false });
}

function publicProduct(saved) {
  const product = {};
  for (const key of PUBLIC_PRODUCT_KEYS) {
    product[key] = saved?.[key];
  }
  return product;
}

function queryOn(client) {
  return (sql, params) => client.query(sql, params);
}

export async function handleShopProductEdit({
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

  if (!pool || typeof pool.connect !== 'function') {
    return jsonResult(500, { ok: false });
  }

  let client;
  try {
    client = await pool.connect();
    const saved = await saveShopProductEdit(
      queryOn(client),
      { ...(input && typeof input === 'object' ? input : {}), id },
      { photoExists },
    );
    return jsonResult(200, { ok: true, product: publicProduct(saved) });
  } catch (error) {
    if (error?.code === 'SHOP_EDIT_INVALID' || error?.code === 'SHOP_DRAFT_INVALID') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    if (error?.code === 'SHOP_EDIT_NOT_FOUND') {
      return jsonResult(404, { ok: false, message: error.message });
    }
    if (error?.code === 'SHOP_EDIT_NOT_READY') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    if (error?.code === 'SHOP_EDIT_PHOTO_UNAVAILABLE') {
      return jsonResult(503, { ok: false, message: error.message });
    }
    return jsonResult(500, { ok: false });
  } finally {
    if (client) client.release();
  }
}

/** 상품 임시저장 요청. Next.js 경로와 운영 DB는 연결하지 않는다. */

import { saveShopProductDraft } from './save-shop-product-draft.js';

const PUBLIC_PRODUCT_KEYS = [
  'id',
  'status',
  'price_won',
  'stock_qty',
  'use_options',
  'total_stock',
  'sold_out',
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

// 저장 HTML은 서버에서 정리한다. 이 초안 응답에는 HTML을 넣지 않는다.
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

export async function handleShopProductDraftSave({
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
    const saved = await saveShopProductDraft(queryOn(client), input);
    return jsonResult(200, { ok: true, product: publicProduct(saved) });
  } catch (error) {
    if (error?.code === 'SHOP_DRAFT_INVALID') {
      return jsonResult(400, { ok: false, message: error.message });
    }
    return jsonResult(500, { ok: false });
  } finally {
    if (client) client.release();
  }
}

/** 판매 중·중지 상품 수정. 같은 ID와 판매 상태·최초 판매 시각을 유지한다. */

import {
  normalizeShopProductDraft,
  PRODUCT_COLUMNS,
  productParams,
  readSaved,
  replaceChildren,
  rowsOf,
} from './save-shop-product-draft.js';

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}

export async function saveShopProductEdit(query, input = {}, { photoExists } = {}) {
  if (typeof query !== 'function') fail('SHOP_EDIT_INVALID', 'DB 실행기가 필요합니다.');
  const draft = normalizeShopProductDraft(input);
  if (!draft.id) fail('SHOP_EDIT_INVALID', '상품 ID가 필요합니다.');

  await query('BEGIN');
  try {
    const existing = rowsOf(
      await query(
        `select id, status, sale_started_at::text as sale_started_at
         from public.shop_products
         where id = $1
         for update`,
        [draft.id],
      ),
    );
    const current = existing[0];
    if (!current) fail('SHOP_EDIT_NOT_FOUND', '상품을 찾을 수 없습니다.');
    if (current.status !== 'on_sale' && current.status !== 'stopped') {
      fail('SHOP_EDIT_INVALID', '판매 중이거나 판매 중지된 상품만 수정합니다.');
    }

    if (current.status === 'on_sale') {
      if (typeof photoExists !== 'function') {
        fail('SHOP_EDIT_PHOTO_UNAVAILABLE', '사진 저장 설정이 필요합니다.');
      }
      if (!(await photoExists(draft.mainPhotoRef))) {
        fail('SHOP_EDIT_NOT_READY', '대표 사진이 없습니다.');
      }
      // 옵션 마지막 행 삭제 가드를 피하려고 같은 트랜잭션 안에서만 잠시 중지한다.
      await query(`update public.shop_products set status = 'stopped' where id = $1`, [draft.id]);
    }

    await query('delete from public.shop_product_options where product_id = $1', [draft.id]);
    await query('delete from public.shop_product_photos where product_id = $1', [draft.id]);
    const values = productParams(draft, 'stopped');
    const sets = PRODUCT_COLUMNS.map((column, index) => `${column} = $${index + 2}`).join(', ');
    await query(`update public.shop_products set ${sets} where id = $1`, [draft.id, ...values]);
    await replaceChildren(query, draft.id, draft);

    if (current.status === 'on_sale') {
      const readyRows = rowsOf(
        await query(
          `select private.shop_product_sale_ready(p) as ready
           from public.shop_products p
           where p.id = $1`,
          [draft.id],
        ),
      );
      if (!readyRows[0]?.ready) {
        fail('SHOP_EDIT_NOT_READY', '필수 항목이 비어 판매 중 상품을 저장할 수 없습니다.');
      }
      await query(`update public.shop_products set status = 'on_sale' where id = $1`, [draft.id]);
      await query(`update public.shop_products set sale_started_at = $2::timestamptz where id = $1`, [
        draft.id,
        current.sale_started_at,
      ]);
    }

    const saved = await readSaved(query, draft.id);
    await query('COMMIT');
    return saved;
  } catch (error) {
    try {
      await query('ROLLBACK');
    } catch {
      // 연결이 이미 끊긴 경우에는 원래 오류를 그대로 돌려준다.
    }
    if (error?.code === '23514') {
      fail('SHOP_EDIT_NOT_READY', '필수 항목이 비어 판매 중 상품을 저장할 수 없습니다.');
    }
    if (error?.code === 'SHOP_DRAFT_INVALID') {
      fail('SHOP_EDIT_INVALID', error.message);
    }
    throw error;
  }
}

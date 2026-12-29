/** 상품 판매 시작·중지. 기존 sale_ready와 상태 변경 트리거를 재사용한다. */

const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');

function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}

function rowsOf(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.rows)) return result.rows;
  throw new Error('DB 실행기 결과를 읽을 수 없습니다.');
}

function saleNotReadyMessage(noticeItem) {
  if (noticeItem == null || noticeItem === '') {
    return '고시 품목을 선택하지 않아 판매를 시작할 수 없습니다.';
  }
  if (noticeItem !== 'office') {
    return '현재 등록 폼에서 지원하지 않는 고시 품목이라 판매를 시작할 수 없습니다.';
  }
  return '필수 항목이 비어 판매를 시작할 수 없습니다.';
}

async function readSaleState(query, productId) {
  const rows = rowsOf(
    await query(
      `select p.id, p.status, s.total_stock, s.sold_out, p.sale_started_at
       from public.shop_products p
       join public.shop_product_stock s on s.id = p.id
       where p.id = $1`,
      [productId],
    ),
  );
  return rows[0] || null;
}

export async function changeShopProductSaleState(query, { id, nextStatus, photoExists } = {}) {
  if (typeof query !== 'function') fail('SHOP_SALE_INVALID', 'DB 실행기가 필요합니다.');
  if (!isUuid(id)) fail('SHOP_SALE_INVALID', '상품 ID가 올바르지 않습니다.');
  if (nextStatus !== 'on_sale' && nextStatus !== 'stopped') {
    fail('SHOP_SALE_INVALID', '판매 상태가 올바르지 않습니다.');
  }

  let lockedNoticeItem;
  await query('BEGIN');
  try {
    const locked = rowsOf(
      await query(
        `select id, status, main_photo_ref, notice_item
         from public.shop_products
         where id = $1
         for update`,
        [id],
      ),
    );
    const current = locked[0];
    if (!current) fail('SHOP_SALE_MISSING', '상품이 없습니다.');
    lockedNoticeItem = current.notice_item;

    if (nextStatus === 'on_sale') {
      if (typeof photoExists !== 'function' || !(await photoExists(current.main_photo_ref))) {
        fail('SHOP_SALE_NOT_READY', '대표 사진이 없습니다.');
      }
      const readyRows = rowsOf(
        await query(
          `select private.shop_product_sale_ready(p) as ready
           from public.shop_products p
           where p.id = $1`,
          [id],
        ),
      );
      if (!readyRows[0]?.ready) {
        fail('SHOP_SALE_NOT_READY', saleNotReadyMessage(current.notice_item));
      }
      if (current.status !== 'on_sale') {
        await query(`update public.shop_products set status = 'on_sale' where id = $1`, [id]);
      }
    } else if (current.status === 'draft') {
      fail('SHOP_SALE_INVALID', '판매 중인 상품만 중지합니다.');
    } else if (current.status === 'on_sale') {
      await query(`update public.shop_products set status = 'stopped' where id = $1`, [id]);
    }

    const saved = await readSaleState(query, id);
    await query('COMMIT');
    return saved;
  } catch (error) {
    try {
      await query('ROLLBACK');
    } catch {
      // 연결이 이미 끊긴 경우에는 원래 오류를 그대로 돌려준다.
    }
    if (error?.code === '23514') {
      fail('SHOP_SALE_NOT_READY', saleNotReadyMessage(lockedNoticeItem));
    }
    throw error;
  }
}

/** 직원 상품 복사. 원본은 유지하고 새 초안만 만든다. 공개 목록과 운영 DB 연결은 하지 않는다. */

const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');

const COPY_COLUMNS = [
  'category',
  'name',
  'price_won',
  'use_options',
  'main_photo_ref',
  'detail_mode',
  'detail_write',
  'detail_html',
  'condition',
  'model_name',
  'brand',
  'maker',
  'origin',
  'kc_status',
  'kc_org',
  'kc_no',
  'energy_status',
  'energy_grade',
  'notice_item',
  'imported',
  'parallel_import',
  'portable',
  'notice_product_name',
  'notice_model_name',
  'notice_kc_mark',
  'notice_kc_identifier',
  'notice_kc_exempt',
  'notice_rated_voltage',
  'notice_power_consumption',
  'notice_energy_grade',
  'notice_release_year_month',
  'notice_manufacturer',
  'notice_importer',
  'notice_parallel_import',
  'notice_country',
  'notice_size',
  'notice_weight',
  'notice_main_specs',
  'notice_warranty',
  'notice_as_manager_phone',
  'ship_fee_type',
  'ship_amount_won',
  'island_fee_won',
  'ship_method',
  'ship_period',
  'return_fee_won',
  'exchange_fee_won',
  'as_phone',
  'as_guide',
  'special_note',
];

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

export async function copyShopProduct(query, id) {
  if (typeof query !== 'function') fail('SHOP_COPY_INVALID', 'DB 실행기가 필요합니다.');
  const productId = String(id ?? '');
  if (!isUuid(productId)) fail('SHOP_COPY_INVALID', '상품 ID가 올바르지 않습니다.');

  await query('BEGIN');
  try {
    const existing = rowsOf(
      await query('select id, status from public.shop_products where id = $1 for update', [productId]),
    );
    if (!existing[0]) fail('SHOP_COPY_NOT_FOUND', '복사할 상품이 없습니다.');

    const inserted = rowsOf(
      await query(
        `insert into public.shop_products (status, stock_qty, ${COPY_COLUMNS.join(', ')})
         select 'draft', null, ${COPY_COLUMNS.join(', ')}
         from public.shop_products
         where id = $1
         returning id, status, stock_qty, use_options`,
        [productId],
      ),
    );
    const copyId = inserted[0]?.id;
    if (!copyId) fail('SHOP_COPY_NOT_FOUND', '복사할 상품이 없습니다.');

    await query(
      `insert into public.shop_product_options (product_id, sort_order, name, extra_won, stock_qty)
       select $2, sort_order, name, extra_won, null
       from public.shop_product_options
       where product_id = $1
       order by sort_order, id`,
      [productId, copyId],
    );
    await query(
      `insert into public.shop_product_photos (product_id, sort_order, photo_ref)
       select $2, sort_order, photo_ref
       from public.shop_product_photos
       where product_id = $1
       order by sort_order, id`,
      [productId, copyId],
    );

    const saved = rowsOf(
      await query(
        `select p.id, p.status, p.price_won, p.stock_qty, p.use_options, s.total_stock, s.sold_out
         from public.shop_products p
         join public.shop_product_stock s on s.id = p.id
         where p.id = $1`,
        [copyId],
      ),
    );
    await query('COMMIT');
    return saved[0];
  } catch (error) {
    try {
      await query('ROLLBACK');
    } catch {
      // 연결이 이미 끊긴 경우에는 원래 오류를 그대로 돌려준다.
    }
    throw error;
  }
}

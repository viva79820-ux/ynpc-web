/** 직원 상품 목록 조회. 공개 목록과 운영 DB 연결은 하지 않는다. */

const LIST_SQL = `
select
  p.id,
  p.status,
  p.category,
  p.name,
  p.model_name,
  p.notice_model_name,
  p.notice_main_specs,
  p.price_won,
  p.use_options,
  s.total_stock,
  s.sold_out
from public.shop_products p
join public.shop_product_stock s on s.id = p.id
order by p.updated_at desc, p.id desc
`;

function rowsOf(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.rows)) return result.rows;
  throw new Error('DB 실행기 결과를 읽을 수 없습니다.');
}

function wholeOrNull(value) {
  if (value == null || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isSafeInteger(number) ? number : null;
}

function text(value) {
  return String(value || '').trim();
}

function listProduct(row) {
  const totalStock = wholeOrNull(row.total_stock);
  return {
    id: row.id,
    status: row.status,
    category: row.category,
    name: row.name,
    model_name: text(row.model_name),
    notice_model_name: text(row.notice_model_name),
    notice_main_specs: text(row.notice_main_specs),
    price_won: wholeOrNull(row.price_won),
    use_options: row.use_options === true,
    total_stock: totalStock,
    sold_out: row.sold_out === true && totalStock === 0,
  };
}

export async function listShopProducts(query) {
  if (typeof query !== 'function') {
    throw new Error('DB 실행기가 필요합니다.');
  }
  return rowsOf(await query(LIST_SQL)).map(listProduct);
}

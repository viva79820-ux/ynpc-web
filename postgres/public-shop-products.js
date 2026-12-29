/** 판매 중인 공개 상품 뷰만 읽는다. 초안·판매 중지 행은 반환하지 않는다. */

const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');

const listSql = `
select id, category, name, price_won, main_photo_ref, total_stock, sold_out, sale_started_at
from public.public_shop_product_list
where ($1::text is null or category = $1)
order by sale_started_at desc, id desc
`;

const detailSql = `
select *
from public.public_shop_product_detail
where id = $1
`;

const optionsSql = `
select o.id, o.name, o.extra_won, o.stock_qty
from public.shop_product_options o
join public.public_shop_product_detail p on p.id = o.product_id
where p.id = $1
order by o.sort_order, o.id
`;

const extraPhotoCountSql = `
select count(*)::int as extra_photo_count
from public.shop_product_photos ph
join public.public_shop_product_detail p on p.id = ph.product_id
where p.id = $1
`;

function rowsOf(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.rows)) return result.rows;
  throw new Error('DB 실행기 결과를 읽을 수 없습니다.');
}

export function isPublicShopProductId(value) {
  return isUuid(value);
}

export async function listPublicShopProducts(query, category = null) {
  const filter = category ? String(category) : null;
  return rowsOf(await query(listSql, [filter]));
}

export async function getPublicShopProduct(query, id) {
  if (!isUuid(id)) return null;
  const rows = rowsOf(await query(detailSql, [id]));
  const product = rows[0];
  if (!product) return null;
  const options = product.use_options ? rowsOf(await query(optionsSql, [id])) : [];
  const extraRows = rowsOf(await query(extraPhotoCountSql, [id]));
  const extraPhotoCount = Number(extraRows[0]?.extra_photo_count);
  return {
    ...product,
    options,
    extra_photo_count: Number.isSafeInteger(extraPhotoCount) && extraPhotoCount > 0 ? extraPhotoCount : 0,
  };
}

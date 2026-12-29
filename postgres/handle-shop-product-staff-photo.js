/** 직원 상품 사진 읽기. 초안·판매 중·판매 중지 사진을 직원에게만 전달한다. */

import { isShopPhotoRef } from '../lib/shop-product-photo.js';

const isUuid = (value) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value || '');
const contentTypes = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const noStore = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

const PHOTO_SQL = `
with staff_product as (
  select id, main_photo_ref
  from public.shop_products
  where id = $1::uuid and status in ('draft', 'on_sale', 'stopped')
),
photos as (
  select 0 as photo_index, main_photo_ref as photo_ref
  from staff_product
  where nullif(btrim(main_photo_ref), '') is not null
  union all
  select (row_number() over (order by p.sort_order, p.id))::int as photo_index,
         p.photo_ref
  from public.shop_product_photos p
  where p.product_id = (select id from staff_product)
)
select photo_ref
from photos
where photo_index = $2
`;

function json(body, status) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
}

function denied(access) {
  const status = access?.status === 403 ? 403 : 401;
  return json({ ok: false }, status);
}

function badRequest() {
  return json({ ok: false, message: '요청이 올바르지 않습니다.' }, 400);
}

function notFound() {
  return json({ ok: false, message: '상품 사진을 찾을 수 없습니다.' }, 404);
}

function serverError() {
  return json({ ok: false, message: '상품 사진을 불러오지 못했습니다.' }, 500);
}

function parseIndex(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 0 ? value : null;
  }
  if (typeof value !== 'string' || !/^(0|[1-9][0-9]*)$/.test(value)) return null;
  const index = Number(value);
  return Number.isSafeInteger(index) ? index : null;
}

function rowsOf(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.rows)) return result.rows;
  throw new Error('DB 실행기 결과를 읽을 수 없습니다.');
}

function photoBytes(value) {
  if (!value) return null;
  if (value instanceof Uint8Array) return value.byteLength ? value : null;
  if (value instanceof ArrayBuffer) return value.byteLength ? new Uint8Array(value) : null;
  if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) {
    return value.byteLength ? new Uint8Array(value) : null;
  }
  return null;
}

function queryOn(client) {
  return (sql, params) => client.query(sql, params);
}

export async function handleStaffShopProductPhoto({
  requireStaff,
  pool,
  headers,
  readPhoto,
  request,
  id,
  index,
} = {}) {
  if (typeof requireStaff !== 'function') return serverError();

  let access;
  try {
    access = await requireStaff(headers);
  } catch {
    return serverError();
  }
  if (!access?.ok) return denied(access);

  if (!request || request.method !== 'GET') return badRequest();
  if (!isUuid(id)) return badRequest();
  const photoIndex = parseIndex(index);
  if (photoIndex == null) return badRequest();
  const url = new URL(request.url);
  if ([...url.searchParams.keys()].length) return badRequest();
  if (typeof readPhoto !== 'function' || !pool || typeof pool.connect !== 'function') {
    return serverError();
  }

  let client;
  try {
    client = await pool.connect();
    const rows = rowsOf(await queryOn(client)(PHOTO_SQL, [id, photoIndex]));
    const photoRef = rows[0]?.photo_ref;
    if (!isShopPhotoRef(photoRef)) return notFound();
    const bytes = photoBytes(await readPhoto(photoRef));
    if (!bytes) return notFound();
    const extension = photoRef.slice(photoRef.lastIndexOf('.') + 1);
    return new Response(bytes, {
      status: 200,
      headers: {
        ...noStore,
        'content-type': contentTypes[extension],
      },
    });
  } catch {
    return serverError();
  } finally {
    if (client) client.release();
  }
}

import { getAuthPool } from '../../../../../../../lib/auth-pool.js';
import {
  isShopPhotoStorageConfigured,
  readShopProductPhoto,
  shopPhotoUnavailableResponse,
} from '../../../../../../../lib/shop-product-photo.js';
import { handlePublicShopProductPhoto } from '../../../../../../../postgres/handle-shop-product-photo.js';

function present(name) {
  return Boolean(process.env[name] && String(process.env[name]).trim());
}

function shopPhotoPreparingResponse() {
  return Response.json(
    { error: '상품 사진을 준비 중입니다.' },
    { status: 503, headers: { 'cache-control': 'no-store' } },
  );
}

export async function GET(request, { params }) {
  if (!present('DATABASE_URL')) return shopPhotoPreparingResponse();
  if (!isShopPhotoStorageConfigured()) return shopPhotoUnavailableResponse();

  const { id, index } = await params;
  const pool = getAuthPool();
  return handlePublicShopProductPhoto(
    (sql, values) => pool.query(sql, values),
    readShopProductPhoto,
    request,
    id,
    index,
  );
}
